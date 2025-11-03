from agents import WebSearchTool, Agent, ModelSettings, TResponseInputItem, Runner, RunConfig, trace
from openai.types.shared.reasoning import Reasoning
import json
from typing import Optional, Literal

from pydantic import BaseModel

CSV_HEADER = "Brand,Location Name,Full Address"

# Tool definitions
web_search_preview = WebSearchTool(
  search_context_size="high",
  user_location={
    "country": "US",
    "type": "approximate"
  }
)
web_search = Agent(
  name="Web Search",
  instructions="""You receive a location (city, DMA, or US state) and a single brand name per request.
Return a CSV with the header exactly:
Brand,Location Name,Full Address
Include one row per distinct physical location you can verify for the brand inside the specified area (treat DMAs as their full metro coverage and states as statewide coverage).
Search broadly (official store locator, mapping sites, directories) until you are confident you have covered all locations; capture kiosks and authorized retailers if they appear to serve the brand.
If you cannot find any location for the brand in that area, output a single row with Location Name set to Not Found and Full Address set to Not Found.
Output ONLY the CSV rows (no commentary, citations, or explanations).""",
  model="gpt-5",
  tools=[
    web_search_preview
  ],
  model_settings=ModelSettings(
    store=True,
    reasoning=Reasoning(
      effort="low"
    )
  )
)


agent = Agent(
  name="Agent",
  instructions="""Given a user's text, respond ONLY with a JSON object containing:
- location (string describing a city, DMA, or US state)
- company (string)
- competitors (array of strings, empty array if none are known)
Example: {"location": "Seattle, WA", "company": "Starbucks", "competitors": ["Peet's Coffee", "Dutch Bros"]}
Do not add commentary, markdown, or additional text outside the JSON.""",
  model="gpt-5",
  model_settings=ModelSettings(
    store=True,
    reasoning=Reasoning(
      effort="low"
    )
  )
)


agent1 = Agent(
  name="Agent",
  instructions="The user has rejected the plan, ask the user to specify the Location, Company and Competitors manually",
  model="gpt-5",
  model_settings=ModelSettings(
    store=True,
    reasoning=Reasoning(
      effort="low"
    )
  )
)


agent2 = Agent(
  name="Agent",
  instructions="Ask the user if there's anything the data is missing",
  model="gpt-5",
  model_settings=ModelSettings(
    store=True,
    reasoning=Reasoning(
      effort="low"
    )
  )
)


class WorkflowInput(BaseModel):
  input_as_text: str
  selected_competitors: Optional[list[str]] = None
  approve_lookup: Optional[bool] = None


class PendingApproval(BaseModel):
  type: Literal["lookup"]
  message: str
  location: str
  company: str
  competitors: list[str]


class WorkflowResult(BaseModel):
  status: Literal["pending_approval", "completed"]
  location: str
  company: str
  competitors: list[str]
  csv: Optional[str] = None
  pending_approval: Optional[PendingApproval] = None


def _default_approval_handler(message: str) -> bool:
  """Basic approval implementation that can be swapped out if needed."""
  if message:
    print(f"[approval] {message}")
  return True


async def _run_agent_step(
  agent_instance: Agent,
  conversation_history: list[TResponseInputItem],
  trace_metadata: dict[str, str]
) -> str:
  """Execute an agent, update the conversation history, and return its text output."""
  agent_result_temp = await Runner.run(
    agent_instance,
    input=[*conversation_history],
    run_config=RunConfig(trace_metadata=trace_metadata)
  )

  conversation_history.extend([item.to_input_item() for item in agent_result_temp.new_items])
  output_text: Optional[str] = agent_result_temp.final_output_as(str)
  return output_text or ""


def _parse_structured_brief(raw_text: str) -> tuple[str, str, list[str]]:
  """Decode the agent brief JSON into location, company, and competitors."""
  try:
    data = json.loads(raw_text)
  except json.JSONDecodeError as exc:
    raise ValueError("Failed to parse agent summary JSON.") from exc

  location = data.get("location") or data.get("city")
  company = data.get("company")
  competitors = data.get("competitors") or []

  if not isinstance(location, str) or not location.strip():
    raise ValueError("Agent summary missing 'location'.")
  if not isinstance(company, str) or not company.strip():
    raise ValueError("Agent summary missing 'company'.")
  if not isinstance(competitors, list):
    raise ValueError("'competitors' must be a list.")

  clean_competitors = [item for item in (c.strip() for c in competitors if isinstance(c, str)) if item]
  return location.strip(), company.strip(), clean_competitors


def _build_web_search_prompt(location: str, brand: str) -> str:
  lines = [
    "The user needs retail location data formatted as CSV.",
    f"Search location: {location}",
    f"Brand: {brand}",
    "List every location you can find for this brand within the specified area (treat DMAs as their broader metro and states as statewide coverage).",
    "Return the CSV now. Remember: header must be 'Brand,Location Name,Full Address' and include no commentary."
  ]
  return "\n".join(lines)


def _normalise_csv_output(raw_csv: str) -> str:
  """Strip any commentary or trailing sections outside the CSV."""
  candidate_lines = [line.strip() for line in raw_csv.splitlines()]
  csv_lines = []
  for line in candidate_lines:
    if not line:
      continue
    lower_line = line.lower()
    if lower_line.startswith("sources"):
      break
    if lower_line.startswith("notes"):
      break
    csv_lines.append(line)
  if not csv_lines:
    raise ValueError("Web search returned no CSV lines.")
  header = csv_lines[0].replace(" ", "")
  if header.lower() != CSV_HEADER.replace(" ", "").lower():
    raise ValueError("CSV header is not in the expected format.")
  return "\n".join(csv_lines)


def _extract_csv_rows(raw_csv: str, fallback_brand: str) -> list[str]:
  """Return the data rows from a CSV payload, validating the header."""
  cleaned = _normalise_csv_output(raw_csv)
  lines = [line for line in cleaned.splitlines() if line.strip()]

  if len(lines) <= 1:
    return [f"{fallback_brand},Not Found,Not Found"]

  rows = lines[1:]
  return rows


async def _collect_rows_for_brands(
  location: str,
  brands: list[str],
  conversation_history: list[TResponseInputItem],
  trace_metadata: dict[str, str]
) -> list[str]:
  """Run the web search agent for each brand and accumulate unique CSV rows."""
  seen_rows: set[str] = set()
  combined_rows: list[str] = []

  for brand in brands:
    search_prompt = _build_web_search_prompt(location, brand)
    conversation_history.append({
      "role": "user",
      "content": [
        {
          "type": "input_text",
          "text": search_prompt
        }
      ]
    })

    try:
      raw_csv = await _run_agent_step(web_search, conversation_history, trace_metadata)
      rows = _extract_csv_rows(raw_csv, brand)
    except Exception:
      rows = [f"{brand},Not Found,Not Found"]

    brand_rows_added = False
    for row in rows:
      if not row.strip():
        continue
      if row not in seen_rows:
        seen_rows.add(row)
        combined_rows.append(row)
        brand_rows_added = True

    if not brand_rows_added:
      fallback_row = f"{brand},Not Found,Not Found"
      if fallback_row not in seen_rows:
        seen_rows.add(fallback_row)
        combined_rows.append(fallback_row)

  return combined_rows


# Main code entrypoint
async def run_workflow(workflow_input: WorkflowInput) -> WorkflowResult:
  with trace("Atlas Retriever"):
    state = {

    }
    workflow = workflow_input.model_dump()
    trace_metadata = {
      "__trace_source__": "agent-builder",
      "workflow_id": "wf_68f92a05f6708190b63e60e1c7e4eff902120c1ba4cd2b63"
    }
    conversation_history: list[TResponseInputItem] = [
      {
        "role": "user",
        "content": [
          {
            "type": "input_text",
            "text": workflow["input_as_text"]
          }
        ]
      }
    ]
    agent_brief = await _run_agent_step(agent, conversation_history, trace_metadata)
    location, company, competitors = _parse_structured_brief(agent_brief)

    brands = [company, *competitors]
    deduped_brands: list[str] = []
    for brand in brands:
      cleaned = brand.strip()
      if cleaned and cleaned not in deduped_brands:
        deduped_brands.append(cleaned)
    if not deduped_brands:
      deduped_brands = [company.strip() or company]
    brands = deduped_brands

    company_clean = company.strip()
    normalised_company = company_clean.lower()
    competitor_options = [
      brand.strip()
      for brand in brands
      if brand.strip() and brand.strip().lower() != normalised_company
    ]

    if not workflow_input.approve_lookup:
      pending_approval = PendingApproval(
        type="lookup",
        message="Confirm the brands to include before running the location lookup.",
        location=location,
        company=company_clean,
        competitors=competitor_options
      )
      return WorkflowResult(
        status="pending_approval",
        location=location,
        company=company_clean,
        competitors=competitor_options,
        pending_approval=pending_approval
      )

    selected_competitors_input = workflow_input.selected_competitors or competitor_options
    final_competitors: list[str] = []
    seen_competitors: set[str] = set()
    for candidate in selected_competitors_input:
      cleaned = candidate.strip()
      if not cleaned:
        continue
      lowered = cleaned.lower()
      if lowered == normalised_company or lowered in seen_competitors:
        continue
      seen_competitors.add(lowered)
      final_competitors.append(cleaned)

    brands_to_lookup = [company_clean, *final_competitors] if company_clean else final_competitors
    if not brands_to_lookup:
      raise RuntimeError("No valid brands available for lookup after applying approvals.")

    csv_rows = await _collect_rows_for_brands(
      location,
      brands_to_lookup,
      conversation_history,
      trace_metadata
    )

    if not csv_rows:
      raise RuntimeError("Workflow completed without generating location CSV data.")

    csv_output = "\n".join([CSV_HEADER, *csv_rows])

    return WorkflowResult(
      status="completed",
      location=location,
      company=company_clean,
      competitors=final_competitors,
      csv=csv_output
    )
