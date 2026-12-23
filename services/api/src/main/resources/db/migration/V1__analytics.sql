-- Usage metrics only. No message text and no IP addresses.
CREATE TABLE chat_events (
    id             BIGSERIAL PRIMARY KEY,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    session_id     UUID        NOT NULL,
    category       VARCHAR(32) NOT NULL,
    project        VARCHAR(80),
    answered       BOOLEAN     NOT NULL,
    error          BOOLEAN     NOT NULL,
    latency_ms     INTEGER     NOT NULL,
    first_token_ms INTEGER,
    input_tokens   INTEGER     NOT NULL DEFAULT 0,
    output_tokens  INTEGER     NOT NULL DEFAULT 0
);

CREATE INDEX chat_events_created_at ON chat_events (created_at);
