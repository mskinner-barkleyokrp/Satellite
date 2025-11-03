import asyncio

from flask import Flask, jsonify, request
from flask_cors import CORS
from pydantic import BaseModel, ValidationError

from main import WorkflowInput, WorkflowResult, run_workflow

app = Flask("Atlas Retriever API")
CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)


class RunRequest(BaseModel):
  prompt: str
  approveLookup: bool | None = None
  selectedCompetitors: list[str] | None = None


@app.route("/", methods=["GET"])
def read_root():
  return jsonify({"message": "Atlas Retriever API is running."})


@app.route("/api/run", methods=["POST"])
def execute_workflow():
  payload_json = request.get_json(silent=True)
  if payload_json is None:
    return jsonify({"detail": "Invalid JSON payload."}), 400

  try:
    payload = RunRequest(**payload_json)
  except ValidationError as exc:
    return jsonify({"detail": f"Invalid input: {exc}"}), 400

  try:
    workflow_input = WorkflowInput(
      input_as_text=payload.prompt,
      approve_lookup=payload.approveLookup,
      selected_competitors=payload.selectedCompetitors
    )
  except ValidationError as exc:
    return jsonify({"detail": f"Invalid input: {exc}"}), 400
  except Exception as exc:
    return jsonify({"detail": f"Invalid input: {exc}"}), 400

  try:
    workflow_result: WorkflowResult = asyncio.run(run_workflow(workflow_input))
  except Exception as exc:
    return jsonify({"detail": f"Workflow failed: {exc}"}), 500

  return jsonify(workflow_result.model_dump())
