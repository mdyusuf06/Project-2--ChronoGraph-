from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Literal


# ── Unified Raw Message Schema ────────────────────────────────────────────────
class RawMessage(BaseModel):
    """Unified schema for all ingested data — the contract between ingestion & extraction"""

    id: str
    source: Literal["slack", "github", "jira"]
    timestamp: datetime                        # CRITICAL: every record MUST have a timestamp
    author: str                                # engineer's name or handle
    content: str                               # raw text to be fed into the LLM extractor
    metadata: dict = Field(default_factory=dict)


class SlackMessage(RawMessage):
    source: Literal["slack"] = "slack"
    channel_id: str
    channel_name: Optional[str] = None
    thread_ts: Optional[str] = None            # for thread context


class GitHubPR(RawMessage):
    source: Literal["github"] = "github"
    pr_number: int
    pr_title: str
    repo: str
    state: Literal["open", "closed", "merged"]
    merged_at: Optional[datetime] = None


class JiraTicket(RawMessage):
    source: Literal["jira"] = "jira"
    ticket_key: str                            # e.g. "INFRA-42"
    summary: str
    status: str
    priority: Optional[str] = None
    labels: list[str] = Field(default_factory=list)
