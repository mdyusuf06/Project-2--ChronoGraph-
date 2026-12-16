from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError
from datetime import datetime
from loguru import logger
from tenacity import retry, stop_after_attempt, wait_exponential
from config.settings import get_settings
from data_engineering.schemas.raw_schemas import SlackMessage

settings = get_settings()


class SlackConnector:
    def __init__(self):
        self.client = WebClient(token=settings.slack_bot_token)

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    def fetch_channel_history(
        self,
        channel_id: str,
        oldest: float = None,   # Unix timestamp — for time-scoped ingestion
        latest: float = None,
        limit: int = 200
    ) -> list[SlackMessage]:
        """Fetch paginated message history from a Slack channel"""
        messages = []
        cursor = None

        while True:
            try:
                response = self.client.conversations_history(
                    channel=channel_id,
                    oldest=str(oldest) if oldest else None,
                    latest=str(latest) if latest else None,
                    limit=limit,
                    cursor=cursor
                )
                for msg in response["messages"]:
                    # Skip bot messages and system events
                    if msg.get("subtype") or not msg.get("user"):
                        continue

                    messages.append(SlackMessage(
                        id=f"slack_{channel_id}_{msg['ts']}",
                        timestamp=datetime.fromtimestamp(float(msg["ts"])),
                        author=self._resolve_username(msg["user"]),
                        content=msg.get("text", ""),
                        channel_id=channel_id,
                        thread_ts=msg.get("thread_ts"),
                        metadata={
                            "reactions": msg.get("reactions", []),
                            "reply_count": msg.get("reply_count", 0)
                        }
                    ))

                # Pagination
                if response.get("response_metadata", {}).get("next_cursor"):
                    cursor = response["response_metadata"]["next_cursor"]
                else:
                    break

            except SlackApiError as e:
                logger.error(f"Slack API error for channel {channel_id}: {e.response['error']}")
                raise

        logger.info(f"✅ Fetched {len(messages)} messages from channel {channel_id}")
        return messages

    def _resolve_username(self, user_id: str) -> str:
        """Resolve Slack user ID to display name"""
        try:
            info = self.client.users_info(user=user_id)
            return info["user"]["profile"]["display_name"] or info["user"]["name"]
        except Exception:
            return user_id  # fallback to raw ID
