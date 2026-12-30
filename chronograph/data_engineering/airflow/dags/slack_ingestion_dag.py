from datetime import timedelta
import json
import os
from pathlib import Path

from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.utils.dates import days_ago

default_args = {
    "owner": "chronograph_de",
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
    "email_on_failure": False,
}


def extract_slack(**context):
    from config.settings import get_settings
    from data_engineering.connectors.slack_connector import SlackConnector

    settings = get_settings()
    if not settings.slack_channel_ids:
        print("⚠️ No SLACK_CHANNEL_IDS configured; skipping extraction")
        context["ti"].xcom_push(key="slack_messages", value=[])
        return

    connector = SlackConnector()
    all_messages = []

    for channel_id in settings.slack_channel_ids:
        messages = connector.fetch_channel_history(channel_id=channel_id)
        all_messages.extend([m.model_dump(mode="json") for m in messages])

    # Push to XCom for downstream tasks
    context["ti"].xcom_push(key="slack_messages", value=all_messages)
    print(f"✅ Extracted {len(all_messages)} total Slack messages")


def save_raw_slack(**context):
    """Save raw data to intermediate storage before graph extraction."""
    from config.settings import get_settings

    messages = context["ti"].xcom_pull(key="slack_messages", task_ids="extract_slack") or []
    raw_dir_env = os.getenv("CHRONOGRAPH_RAW_DATA_DIR")
    raw_dir = Path(raw_dir_env) if raw_dir_env else get_settings().chronograph_raw_dir
    raw_dir.mkdir(parents=True, exist_ok=True)
    output_path = raw_dir / "slack_messages_raw.json"

    with output_path.open("w", encoding="utf-8") as f:
        json.dump(messages, f, indent=2, default=str)

    print(f"✅ Saved {len(messages)} messages to {output_path}")


def trigger_extraction(**context):
    """Hand off to Graph ML extraction pipeline."""
    from graph_ml.extraction.triple_pipeline import TriplePipeline

    messages = context["ti"].xcom_pull(key="slack_messages", task_ids="extract_slack") or []
    if not messages:
        print("ℹ️ No Slack messages to process; skipping extraction")
        return

    pipeline = TriplePipeline()
    triples_count = pipeline.process_batch(messages, source="slack")
    print(f"✅ Extracted and stored {triples_count} triples into Neo4j")


with DAG(
    dag_id="chronograph_slack_ingestion",
    default_args=default_args,
    description="Ingest Slack messages → Extract triples → Load to Neo4j",
    schedule_interval="@daily",
    start_date=days_ago(1),
    catchup=False,
    tags=["chronograph", "ingestion", "slack"],
) as dag:

    t1 = PythonOperator(task_id="extract_slack",      python_callable=extract_slack)
    t2 = PythonOperator(task_id="save_raw_slack",     python_callable=save_raw_slack)
    t3 = PythonOperator(task_id="trigger_extraction", python_callable=trigger_extraction)

    t1 >> t2 >> t3
