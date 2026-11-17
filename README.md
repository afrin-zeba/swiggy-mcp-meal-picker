# 🍛 Bhookh

**Can't decide what to eat?** Bhookh reads your Swiggy address, looks at nearby open restaurants and their menus, asks a few quick questions, and gives you the **3–4 best options** to pick from.

<p align="center"><img src="docs/screenshot.png" alt="Bhookh setup and quiz screen" width="420"></p>

## Features
- **Bring your own key**: uses your Anthropic API key; it stays in your browser.
- **Your real surroundings**: Swiggy address, open restaurants, live menus.
- **Smart questions**: veg / non-veg / egg, cuisine, group size, budget, delivery time, restrictions (no mushrooms…), goals (protein-rich, cheat meal, light, comfort, budget).
- **Quality floor**: nothing rated below **3.5★** is ever suggested, and restaurants need at least 50 ratings. Dish ratings and bestseller flags are used too.
- **Read-only**: it never touches your cart or places an order. Order in the Swiggy app.

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | Plain HTML, CSS, JavaScript (no build step) |
| Backend | Netlify Functions (2 small proxies) |
| Food data | [Swiggy MCP](https://mcp.swiggy.com/builders/docs/) Food server, OAuth 2.1 + PKCE |
| MCP client | `@modelcontextprotocol/sdk` |
| AI | Anthropic Claude (Sonnet 5.5 / Haiku 5.5), called from your browser |
| Hosting | Netlify (or run locally with Netlify CLI) |

## How to run it

**You need:** Node.js 18+, a Swiggy account, and an [Anthropic API key](https://console.anthropic.com/).

```bash
git clone <this-repo-url> bhookh
cd bhookh
npm install
npm run dev -- --port 8899
```

Then open **http://localhost:8899** and:
1. Paste your Anthropic API key.
2. Click **Connect Swiggy** and log in with your phone number and OTP.
3. Pick an address, answer the quiz, and hit **Find my 3 best options**.

> Use `localhost` only. Swiggy allows `http://localhost` redirects without approval.

## Deploy to Netlify (optional)

```bash
npx netlify deploy --prod
```

Swiggy only accepts HTTPS redirect URLs it has approved. Email **builders@swiggy.in** with your redirect URI `https://<your-site>.netlify.app/` and your use case. Until approved, login works only on localhost.

## How it works
1. Claude turns your answers into a few search terms.
2. Functions fetch nearby restaurants and menus from Swiggy (read-only tools only).
3. Code drops closed, low-rated, out-of-stock and diet-violating options.
4. Claude ranks the rest; its picks are checked against the live data before display.

## Good to know
- Protein and allergen notes are AI guesses from dish names. Confirm with the restaurant.
- Your keys and Swiggy tokens live in your browser's local storage; nothing is stored on a server.
- Unofficial project, not affiliated with Swiggy. Check Swiggy's [terms](https://mcp.swiggy.com/builders/docs/) before sharing widely.


