import { html, raw } from "hono/html";
import { logoPng } from "@/emails/logo";
import type { EmailAttachment } from "@/services/resend";

export type ContactEmailProps = {
	name: string;
	email: string;
	subject: string;
	message: string;
};

// Tokens from nyx-scanner's src/styles/app.css. Dark is the default and goes inline.
const dark = {
	bg: "#08082a",
	surface: "#15163a",
	text: "#dcdcf7",
	dim: "#8f91b5",
	primary: "#7477f5",
	onPrimary: "#f0f0ff",
	primaryContainer: "#262a6e",
};

const light: typeof dark = {
	bg: "#f4f4fb",
	surface: "#e8e8f5",
	text: "#16163a",
	dim: "#5d5f84",
	primary: "#5559d6",
	onPrimary: "#ffffff",
	primaryContainer: "#dfe0ff",
};

const styles = `
	:root { color-scheme: dark light; supported-color-schemes: dark light; }
	@media (prefers-color-scheme: light) {
		.bg { background-color: ${light.bg} !important; }
		.surface { background-color: ${light.surface} !important; }
		.text { color: ${light.text} !important; }
		.dim { color: ${light.dim} !important; }
		.accent { color: ${light.primary} !important; }
		.avatar { background-color: ${light.primaryContainer} !important; color: ${light.text} !important; }
		.button { background-color: ${light.primary} !important; }
		.button-text { color: ${light.onPrimary} !important; }
	}
`;

const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

// html`` escapes each line, so only our own <br> is inserted as raw markup.
const multiline = (text: string) => text.split(/\r?\n/).map((line, i) => html`${i > 0 ? raw("<br>") : ""}${line}`);

const LOGO_ID = "nyx-contact-logo";

export const contactEmailAttachments: EmailAttachment[] = [
	{ filename: "nyx-contact.png", content: logoPng, contentId: LOGO_ID },
];

export const contactEmailText = ({ name, email, message }: ContactEmailProps) =>
	`From: ${name} <${email}>\n\n${message}`;

export const contactEmailHtml = async ({ name, email, subject, message }: ContactEmailProps): Promise<string> => {
	const address = encodeURIComponent(email).replace("%40", "@");
	const replyHref = `mailto:${address}?subject=${encodeURIComponent(`Re: ${subject}`)}`;

	const initial = [...name.trim()][0]?.toUpperCase() ?? "?";
	const preview = message.replace(/\s+/g, " ").trim().slice(0, 90);

	const document = await html`${raw("<!DOCTYPE html>")}
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<meta name="color-scheme" content="dark light" />
		<meta name="supported-color-schemes" content="dark light" />
		<title>${subject}</title>
		<style>${raw(styles)}</style>
	</head>
	<body class="bg text" style="margin:0; padding:0; background-color:${dark.bg}; font-family:${font}; color:${dark.text};">
		<div style="display:none; max-height:0; overflow:hidden;">${name}: ${preview}</div>
		<table class="bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${dark.bg}" style="background-color:${dark.bg};">
			<tr>
				<td align="center" style="padding:40px 16px;">
					<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; table-layout:fixed;">
						<tr>
							<td align="center" style="padding:0 0 24px;">
								<img src="cid:${LOGO_ID}" alt="NyxContact" width="48" height="48" style="display:block; border:0;" />
							</td>
						</tr>
						<tr>
							<td class="surface text" bgcolor="${dark.surface}" style="color:${dark.text}; background-color:${dark.surface}; border-radius:16px; padding:32px; word-wrap:break-word; overflow-wrap:anywhere;">
								<h1 style="margin:0 0 24px; font-size:24px; line-height:1.3; letter-spacing:-0.3px;">${subject}</h1>

								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;">
									<tr>
										<td width="56" valign="middle">
											<div class="avatar" style="width:44px; height:44px; line-height:44px; border-radius:22px; background-color:${dark.primaryContainer}; color:${dark.text}; font-size:18px; font-weight:700; text-align:center;">${initial}</div>
										</td>
										<td valign="middle">
											<div class="text" style="font-size:15px; font-weight:600;">${name}</div>
											<a class="dim" href="mailto:${address}" style="font-size:14px; color:${dark.dim}; text-decoration:none;">${email}</a>
										</td>
									</tr>
								</table>

								<div class="bg text" style="margin:24px 0; padding:20px 24px; background-color:${dark.bg}; border-radius:16px; font-size:16px; line-height:1.7;">
									${multiline(message)}
								</div>

								<table role="presentation" cellpadding="0" cellspacing="0">
									<tr>
										<td class="button" bgcolor="${dark.primary}" style="background-color:${dark.primary}; border-radius:24px;">
											<a class="button-text" href="${replyHref}" style="display:inline-block; padding:0 24px; line-height:48px; color:${dark.onPrimary}; font-size:14px; font-weight:500; text-decoration:none;">Reply by email</a>
										</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="dim" style="padding:20px 0 0; font-size:12px; color:${dark.dim}; text-align:center;">
								Delivered from your site via <span style="font-weight:700;"><span class="text" style="color:${dark.text};">Nyx</span><span class="accent" style="color:${dark.primary};">Contact</span></span>
							</td>
						</tr>
					</table>
				</td>
			</tr>
		</table>
	</body>
</html>`;

	return document.toString();
};
