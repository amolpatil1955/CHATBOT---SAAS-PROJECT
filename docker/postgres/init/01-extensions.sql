-- Enable the pgvector extension so Prisma migrations can create vector columns.
-- Runs once on first container start (empty data volume).
CREATE EXTENSION IF NOT EXISTS vector;
