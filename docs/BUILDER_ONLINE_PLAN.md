# Putting the builder online

**Status (2026-12-25):** a plan. Nothing is online, no account exists, nothing costs money. Ken decides.

The app can put presets on a saber with one button, but only where a builder (`services/builder`) answers. Today that is Ken's Mac. This is how everybody else gets one.

## What a build needs (measured)

| | |
| --- | --- |
| Time | 20 s of one processor on an M1 Max for 15 presets, 11 s for 3. GitHub's Linux machines took about 25 to 45 s, three at a time. The sums below use 50 s |
| Memory | 0.5 GB at most. The sums use 2 GB |
| Disk | about 1.1 GB, nearly all of it the compiler |
| Sent back | 0.3 GB for every 1,000 builds |

The same list again takes no time, because the builder remembers its last answers.

## Places compared

Costs a month, by our own sums from the providers' prices on 2026-12-25.

| Place | 1,000 builds | 5,000 | 10,000 | Can it run away? |
| --- | --- | --- | --- | --- |
| **Google Cloud Run** | $0 | about $2 | about $9 | No: a spending stop pauses it |
| Hugging Face PRO | $9 | $9 | $9 | No, fixed price. Made for AI demos, and it falls asleep when unused |
| DigitalOcean server, 2 GB | $12 | $12 | $12 | No, fixed price. We keep the server up to date ourselves |
| Fly.io, 2 GB, always on | $18 | $18 | $18 | Hardly. We found no spending stop on its price page |
| Cloudflare Containers | about $8 | about $23 | about $41 | Needs a limit of our own. Assumes it stays awake 2 minutes after a build |

Left out: Hetzner (its cheap servers were often sold out, and the American ones cost more than DigitalOcean's), GitHub Actions (every visitor would need a GitHub account, or we would have to give away a key), and compiling inside the visitor's browser, which has its own plan since a first test went well: [`BUILDER_IN_BROWSER_PLAN.md`](BUILDER_IN_BROWSER_PLAN.md).

Prices: [Cloud Run](https://cloud.google.com/run/pricing), [its free part](https://docs.cloud.google.com/free/docs/free-cloud-features), [spending stop](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps), [Hugging Face](https://huggingface.co/pricing), [Spaces need PRO](https://huggingface.co/docs/hub/spaces-overview), [DigitalOcean](https://www.digitalocean.com/pricing/droplets), [Fly.io](https://fly.io/pricing-update/), [Cloudflare](https://developers.cloudflare.com/containers/platform/pricing/), [Hetzner's stock](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/).

## Recommendation: Google Cloud Run with a $5 stop

- It runs only while somebody builds. The free part covers about 3,600 builds a month, 120 a day.
- The spending stop counts what the free part would have cost too. So $5 stops it after about 3,400 builds, which is still inside the free part: normally nothing to pay. Google says the stop is not instant, and what goes over is billed.
- One instance at most to begin with. Busy around the clock for a whole month without a stop, it would cost about $71. That is the worst case the stop protects from.
- When it is paused or down, the app shows the steps for doing it yourself, as it does now.

## Before it opens

Ours, without an account or cost:

1. A container with the compiler, ProffieOS 7.12 and one finished build inside, so the first visitor doesn't wait for one. Built and tested by GitHub on every change.
2. Limits: builds per visitor and per hour, builds per day in total, memory. The compiler runs as a user without rights, and the container holds no secrets. What people send is C++, and our check of it is one layer, not the only one.
3. Keep nothing: no `config.h` in the logs. Say on the page that the settings are sent to the builder. Google logs addresses of visitors by itself; turn that off or say so.
4. The license. ProffieOS is GPL 3: whoever gets a build must be able to get its source. The page offers the `config.h` and links to ProffieOS 7.12; it also needs the board package (`arduino-proffieboard` 4.6).
5. Guides, FAQ and the front page describe the new way.

Ken's:

1. A Google Cloud account with a card, and a project only for this.
2. The $5 stop, before anything runs.
3. The yes to put it online, and to publish the app with it (a merge to `main` is live).

Then: open it without telling anybody, try it on the gray saber from the real site, and only then announce it. To take it back, delete the service; the app returns to the steps by itself.

## Open questions

- How long a build takes on Cloud Run. Known after the first one.
- Whether the first build after a quiet time is much slower.
- Other sabers. The button is confirmed on one 89sabers V3.9-BT. The page says so for each saber.
