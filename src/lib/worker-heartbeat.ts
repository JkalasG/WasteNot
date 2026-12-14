export const heartbeatKey = "wastenot:worker:heartbeat";
export const tickSeconds = 15;
/** The key expires if the worker misses several ticks in a row. */
export const heartbeatTtlSeconds = tickSeconds * 3;
