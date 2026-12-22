import { describe, expect, it } from "vitest";
import { commentExcerpt, commentRecipients, findMentions } from "../packages/core/src/domain/inbox";

const people = [
  { user_id: "mia", name: "Mia Chen", email: "mia.chen@example.com" },
  { user_id: "mi", name: "Mi", email: "mi@example.com" },
  { user_id: "sato", name: "佐藤 美咲", email: "sato@example.com" },
  { user_id: "yamada", name: "山田", email: "taro@example.com" },
  { user_id: "noname", name: null, email: "ops@example.com" },
];

describe("findMentions", () => {
  it("finds people by their name as shown or the start of their email, ignoring case", () => {
    expect(findMentions("@mia chen please check", people)).toEqual(["mia"]);
    expect(findMentions("cc @MIA.CHEN", people)).toEqual(["mia"]);
    expect(findMentions("@ops can you deploy?", people)).toEqual(["noname"]);
    expect(findMentions("@佐藤 美咲 さん、確認お願いします", people)).toEqual(["sato"]);
  });

  it("prefers the longest name and needs the name to end there", () => {
    expect(findMentions("@Mi and @Mia Chen", people)).toEqual(["mi", "mia"]);
    // "@Mia" is not "Mi" followed by more letters, and no one is called Mia.
    expect(findMentions("@Mia", people)).toEqual([]);
    expect(findMentions("@Mi, thanks", people)).toEqual(["mi"]);
  });

  it("allows Japanese text right after the name or before the @", () => {
    expect(findMentions("@山田さん 見てください", people)).toEqual(["yamada"]);
    expect(findMentions("確認@山田", people)).toEqual(["yamada"]);
  });

  it("ignores email addresses, unknown names and repeats", () => {
    expect(findMentions("mail mia.chen@example.com", people)).toEqual([]);
    expect(findMentions("@nobody here", people)).toEqual([]);
    expect(findMentions("@Mi @Mi @mi", people)).toEqual(["mi"]);
    expect(findMentions("", people)).toEqual([]);
  });
});

describe("commentRecipients", () => {
  const audience = people.filter((person) => person.user_id !== "yamada");

  it("notifies the mentioned, then the assignee, never the author or people outside the project", () => {
    expect(
      commentRecipients({ body: "@Mi @山田 @ops", authorUserId: "noname", assigneeUserId: "sato", audience }),
    ).toEqual([
      { userId: "mi", kind: "mentioned" },
      { userId: "sato", kind: "commented" },
    ]);
  });

  it("notifies a mentioned assignee once, as a mention, and an author assignee not at all", () => {
    expect(commentRecipients({ body: "@Mi", authorUserId: "sato", assigneeUserId: "mi", audience })).toEqual([
      { userId: "mi", kind: "mentioned" },
    ]);
    expect(commentRecipients({ body: "done", authorUserId: "mi", assigneeUserId: "mi", audience })).toEqual([]);
    expect(commentRecipients({ body: "done", authorUserId: "mi", assigneeUserId: null, audience })).toEqual([]);
  });
});

describe("commentExcerpt", () => {
  it("keeps one line of at most 140 characters", () => {
    expect(commentExcerpt("  first\n\nsecond  ")).toBe("first second");
    const long = "あ".repeat(200);
    expect([...commentExcerpt(long)]).toHaveLength(140);
    expect(commentExcerpt(long).endsWith("…")).toBe(true);
  });
});
