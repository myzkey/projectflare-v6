import type { InvitationEmail, InvitationMailer } from "@projectflare/core/ports/members";
import type { Env } from "../env";

/**
 * Sends invitations with Cloudflare Email Service (the `send_email` binding named EMAIL).
 * Without the binding or a sender address it sends nothing, and the inviter shares the link by hand.
 */
export function createInvitationMailer(env: Env): InvitationMailer {
  return {
    send: async (email) => {
      if (!env.EMAIL || !env.INVITE_FROM_EMAIL) return false;
      try {
        await env.EMAIL.send({
          to: email.to,
          from: { email: env.INVITE_FROM_EMAIL, name: "ProjectFlare" },
          subject: invitationSubject(email),
          text: invitationText(email),
          html: invitationHtml(email),
        });
        return true;
      } catch (error) {
        console.warn("Invitation email failed", (error as { code?: string }).code ?? error);
        return false;
      }
    },
  };
}

export function invitationSubject(email: InvitationEmail) {
  return `You're invited to ${email.workspaceName} on ProjectFlare`;
}

function invitationLines(email: InvitationEmail) {
  const who = email.inviterName ? `${email.inviterName} invited you` : "You have been invited";
  const where = email.projectName ? `${email.workspaceName} (${email.projectName})` : email.workspaceName;
  return [
    `${who} to join ${where} on ProjectFlare.`,
    `The link works until ${email.expiresAt.slice(0, 10)}. Sign in with ${email.to}.`,
  ];
}

export function invitationText(email: InvitationEmail) {
  return [...invitationLines(email), "", email.url].join("\n");
}

export function invitationHtml(email: InvitationEmail) {
  const [intro, note] = invitationLines(email).map(escapeHtml);
  const url = escapeHtml(email.url);
  return `<p>${intro}</p><p><a href="${url}">Accept the invitation</a></p><p style="color:#71717a">${note}</p>`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}
