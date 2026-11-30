import { describe, expect, test } from "vitest";

import {
  displayInviteLink,
  inviteLink,
  inviteTypeTexts,
  parseInviteBaseUrl,
  whatsappUrl,
} from "./invite-link";
import {
  initialInviteScreenState,
  inviteScreenReducer,
  shownInviteType,
} from "./invite-screen.reducer";
import { initialMembersScreenState, membersScreenReducer } from "./members-screen.reducer";

const TOKEN = "K7fQ2xAbCdEfGhIjKlMnOpQrStUvWxYz0123456789-";

describe("the invite link", () => {
  test("the token goes after the #, never in the path", () => {
    expect(inviteLink("https://sacou.app", "t")).toBe("https://sacou.app/c#t");
  });

  test("the screen shows the host and 6 characters of the token", () => {
    expect(displayInviteLink("https://sacou.app", TOKEN)).toBe("sacou.app/c#K7fQ2x…");
  });

  test("an origin with https is the base; a path, a query or a fragment is refused", () => {
    expect(parseInviteBaseUrl("https://sacou.app", false)).toBe("https://sacou.app");
    expect(parseInviteBaseUrl("HTTPS://Sacou.App", false)).toBe("https://sacou.app");
    for (const wrong of [
      "https://sacou.app/",
      "https://sacou.app/c",
      "https://sacou.app?x=1",
      "https://sacou.app#x",
      "https://user@sacou.app",
      "ftp://sacou.app",
      "sacou.app",
    ]) {
      expect(parseInviteBaseUrl(wrong, true)).toBeNull();
    }
  });

  test("http is only for a development build", () => {
    expect(parseInviteBaseUrl("http://192.168.0.10:8080", false)).toBeNull();
    expect(parseInviteBaseUrl("http://192.168.0.10:8080", true)).toBe("http://192.168.0.10:8080");
  });

  test("without the variable there is no invite", () => {
    expect(parseInviteBaseUrl(undefined, true)).toBeNull();
    expect(parseInviteBaseUrl("", true)).toBeNull();
  });

  test("WhatsApp gets the message through its app scheme, never wa.me", () => {
    const message = inviteTypeTexts("Racha de terça", "dropIn", false).message(
      "https://sacou.app/c#t",
    );
    expect(message).toBe("Entra no Racha de terça no Sacou: https://sacou.app/c#t");
    expect(whatsappUrl(message)).toBe(`whatsapp://send?text=${encodeURIComponent(message)}`);
    expect(whatsappUrl(message)).not.toContain("#");
  });
});

describe("the reducers of screens 19 and 19d hold no token", () => {
  test("the sheet and the confirmations, one at a time", () => {
    const opened = membersScreenReducer(initialMembersScreenState, {
      type: "sheet-opened",
      memberId: "m",
    });
    expect(opened).toEqual({ sheetMemberId: "m", level: null, confirm: null });
    const leaving = membersScreenReducer(opened, { type: "leave-asked" });
    expect(leaving).toEqual({ sheetMemberId: null, level: null, confirm: { kind: "leave" } });
    const removing = membersScreenReducer(leaving, {
      type: "member-confirm-asked",
      kind: "remove",
      memberId: "m",
    });
    expect(removing.confirm).toEqual({ kind: "remove", memberId: "m" });
    expect(membersScreenReducer(removing, { type: "confirm-closed" })).toEqual(
      initialMembersScreenState,
    );
    expect(membersScreenReducer(opened, { type: "sheet-closed" })).toEqual(
      initialMembersScreenState,
    );
  });

  test("a new link clears 'Link copiado' and the confirmation", () => {
    const copied = inviteScreenReducer(initialInviteScreenState, { type: "copied" });
    const asked = inviteScreenReducer(copied, { type: "regenerate-asked" });
    expect(asked).toEqual({
      chosenType: null,
      confirmingRegenerate: true,
      copied: true,
      disablingInviteId: null,
    });
    expect(inviteScreenReducer(asked, { type: "regenerate-closed" }).confirmingRegenerate).toBe(
      false,
    );
    expect(inviteScreenReducer(asked, { type: "link-changed" })).toEqual(initialInviteScreenState);
  });

  test("asking to turn a listed link off keeps its id until the answer", () => {
    const asked = inviteScreenReducer(initialInviteScreenState, {
      type: "disable-asked",
      inviteId: "old",
    });
    expect(asked.disablingInviteId).toBe("old");
    expect(inviteScreenReducer(asked, { type: "disable-closed" }).disablingInviteId).toBeNull();
  });

  /** Criterion 52: the reducer keeps only the type picked, `confirmingRegenerate`, `copied` and the id to turn off. */
  test("picking a type keeps only the type, and clears what spoke of the old link", () => {
    const copied = inviteScreenReducer(initialInviteScreenState, { type: "copied" });
    const asked = inviteScreenReducer(copied, { type: "regenerate-asked" });
    const picked = inviteScreenReducer(asked, { type: "type-chosen", memberType: "dropIn" });

    expect(picked).toEqual({
      chosenType: "dropIn",
      confirmingRegenerate: false,
      copied: false,
      disablingInviteId: null,
    });
    expect(Object.keys(picked).sort()).toEqual([
      "chosenType",
      "confirmingRegenerate",
      "copied",
      "disablingInviteId",
    ]);
    expect(inviteScreenReducer(picked, { type: "link-changed" }).chosenType).toBe("dropIn");
  });
});

/** Criterion 48 (question 267): the type the 19d opens on, and avulso only with mensalistas off. */
describe("the type on screen 19d", () => {
  const picked = inviteScreenReducer(initialInviteScreenState, {
    type: "type-chosen",
    memberType: "dropIn",
  });

  test("mensalistas on: Mensalista before any tap, then the one picked", () => {
    expect(shownInviteType(initialInviteScreenState, true)).toBe("regular");
    expect(shownInviteType(picked, true)).toBe("dropIn");
  });

  test("mensalistas off: always avulso, whatever was picked", () => {
    expect(shownInviteType(initialInviteScreenState, false)).toBe("dropIn");
    expect(
      shownInviteType(
        inviteScreenReducer(initialInviteScreenState, {
          type: "type-chosen",
          memberType: "regular",
        }),
        false,
      ),
    ).toBe("dropIn");
  });

  test("settings still loading: no type, so no link is opened yet", () => {
    expect(shownInviteType(initialInviteScreenState, undefined)).toBeUndefined();
  });
});

/** Criteria 48 and 48a (question 280): the button, the QR line and the message say the type. */
describe("the words of each type", () => {
  const LINK = "https://sacou.app/c#t";

  test("mensalista", () => {
    const texts = inviteTypeTexts("Racha de terça", "regular", true);
    expect(texts.whatsapp).toBe("Mandar convite de mensalista");
    expect(texts.qrHint).toBe("QR de mensalista. Mostre para quem vai ficar fixo.");
    expect(texts.qrLabel).toBe("QR do convite do Racha de terça, para mensalista");
    expect(texts.help).toBe("Mensalista tem prioridade na lista de cada rodada.");
    expect(texts.message(LINK)).toBe(`Entra no Racha de terça como mensalista: ${LINK}`);
  });

  test("avulso", () => {
    const texts = inviteTypeTexts("Racha de terça", "dropIn", true);
    expect(texts.whatsapp).toBe("Mandar convite de avulso");
    expect(texts.qrHint).toBe("QR de avulso. Mostre na quadra para quem chegou.");
    expect(texts.help).toBe("Avulso entra na lista quando abrem as vagas dos avulsos.");
    expect(texts.message(LINK)).toBe(`Entra no Racha de terça como avulso: ${LINK}`);
  });

  test("mensalistas off: the words of before, without a type", () => {
    const texts = inviteTypeTexts("Racha de terça", "dropIn", false);
    expect(texts.whatsapp).toBe("Mandar convite no WhatsApp");
    expect(texts.qrHint).toBe("Mostre na quadra para quem chegou.");
    expect(texts.qrLabel).toBe("QR do convite do Racha de terça");
    expect(texts.help).toBeNull();
    expect(texts.message(LINK)).toBe(`Entra no Racha de terça no Sacou: ${LINK}`);
  });
});
