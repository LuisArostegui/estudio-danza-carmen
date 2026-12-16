import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";

const SCHEDULE_FILE = "src/content/schedule/horario.md";

/**
 * State of the timetable data, shared by the verifiers and the e2e tests.
 * `/horarios/` is complete and indexable only while `isExample` is false
 * (src/pages/horarios/index.astro). Parses the frontmatter, so any valid YAML
 * layout works.
 * @returns {{ isExample: boolean, hasSessions: boolean }}
 */
export function readScheduleState() {
  const frontmatter = readFileSync(SCHEDULE_FILE, "utf8").match(
    /^---\r?\n([\s\S]*?)\r?\n---/,
  )?.[1];
  if (!frontmatter) throw new Error(`${SCHEDULE_FILE} has no frontmatter`);
  const schedule = parseYaml(frontmatter) ?? {};
  return {
    isExample: schedule.isExample === true,
    hasSessions:
      Array.isArray(schedule.sessions) && schedule.sessions.length > 0,
  };
}
