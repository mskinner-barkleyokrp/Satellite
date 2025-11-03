import asyncio
import sys
from typing import NoReturn

from pydantic import ValidationError

from main import WorkflowInput, run_workflow


def _print_usage() -> None:
  print('Usage: python run.py "<company and location prompt>"')


def _parse_args() -> WorkflowInput:
  if len(sys.argv) != 2:
    _print_usage()
    raise SystemExit(1)

  try:
    return WorkflowInput(input_as_text=sys.argv[1])
  except ValidationError as exc:
    print("Invalid workflow input:", exc)
    raise SystemExit(2) from exc


def main() -> NoReturn:
  workflow_input = _parse_args()
  workflow_result = asyncio.run(
    run_workflow(
      WorkflowInput(
        input_as_text=workflow_input.input_as_text,
        approve_lookup=True
      )
    )
  )
  print(workflow_result.csv)
  raise SystemExit(0)


if __name__ == "__main__":
  main()
