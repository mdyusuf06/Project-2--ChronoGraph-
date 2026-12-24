from datetime import datetime, timezone
from typing import Optional

from loguru import logger
from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError
from tenacity import retry, stop_after_attempt, wait_exponential

from config.settings import get_settings
from data_engineering.schemas.raw_schemas import SlackMessage


class SlackConnector:
    def __init__(self):
        settings = get_settings()
        self.client = WebClient(token=settings.slack_bot_token)
        self._user_cache: dict[str, str] = {}

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    def _fetch_history_page(
        self,
        channel_id: str,
        oldest: Optional[float],
        latest: Optional[float],
        limit: int,
        cursor: Optional[str],
    ) -> dict:
        """Fetch a single paginated Slack history page with retry."""
        return self.client.conversations_history(
            channel=channel_id,
            oldest=str(oldest) if oldest is not None else None,
            latest=str(latest) if latest is not None else None,
            limit=limit,
            cursor=cursor,
        )

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    def _fetch_replies_page(self, channel_id: str, thread_ts: str, cursor: Optional[str]) -> dict:
        """Fetch a single paginated Slack thread replies page with retry."""
        return self.client.conversations_replies(
            channel=channel_id,
            ts=thread_ts,
            cursor=cursor,
        )

    def _to_slack_message(self, msg: dict, channel_id: str) -> SlackMessage:
        return SlackMessage(
            id=f"slack_{channel_id}_{msg['ts']}",
            timestamp=datetime.fromtimestamp(float(msg["ts"]), tz=timezone.utc),
            author=self._resolve_username(msg["user"]),
            content=msg.get("text", ""),
            channel_id=channel_id,
            thread_ts=msg.get("thread_ts"),
            metadata={
                "reactions": msg.get("reactions", []),
                "reply_count": msg.get("reply_count", 0),
            },
        )

    def _fetch_thread_replies(self, channel_id: str, thread_ts: str) -> list[SlackMessage]:
        """Fetch replies in a Slack thread, skipping the parent message."""
        replies: list[SlackMessage] = []
        cursor: Optional[str] = None

        while True:
            response = self._fetch_replies_page(channel_id, thread_ts, cursor)
            for reply in response.get("messages", []):
                if reply.get("ts") == thread_ts:
                    continue
                if reply.get("subtype") or not reply.get("user"):
                    continue
                replies.append(self._to_slack_message(reply, channel_id))

            cursor = response.get("response_metadata", {}).get("next_cursor") or None
            if not cursor:
                break

        return replies

    def fetch_channel_history(
        self,
        channel_id: str,
        oldest: Optional[float] = None,   # Unix timestamp — for time-scoped ingestion
        latest: Optional[float] = None,
        limit: int = 200,
    ) -> list[SlackMessage]:
        """Fetch paginated message history and thread replies from a Slack channel."""
        messages: list[SlackMessage] = []
        cursor: Optional[str] = None

        while True:
            try:
                response = self._fetch_history_page(channel_id, oldest, latest, limit, cursor)
                for msg in response.get("messages", []):
                    # Skip bot messages and system events
                    if msg.get("subtype") or not msg.get("user"):
                        continue

                    messages.append(self._to_slack_message(msg, channel_id))
                    if msg.get("reply_count", 0) > 0 and msg.get("ts"):
                        messages.extend(self._fetch_thread_replies(channel_id, msg["ts"]))

                cursor = response.get("response_metadata", {}).get("next_cursor") or None
                if not cursor:
                    break

            except SlackApiError as e:
                error_detail = e.response.get("error", str(e)) if isinstance(e.response, dict) else str(e)
                logger.error(f"Slack API error for channel {channel_id}: {error_detail}")
                raise

        logger.info(f"✅ Fetched {len(messages)} messages from channel {channel_id}")
        return messages

    def _resolve_username(self, user_id: str) -> str:
        """Resolve Slack user ID to display name with in-memory caching."""
        if user_id in self._user_cache:
            return self._user_cache[user_id]
        try:
            info = self.client.users_info(user=user_id)
            profile = info["user"].get("profile", {})
            resolved = profile.get("display_name") or info["user"].get("name") or user_id
        except Exception:
            resolved = user_id  # fallback to raw ID
        self._user_cache[user_id] = resolved
        return resolved
