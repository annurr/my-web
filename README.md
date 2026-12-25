<p align="center"><img src="https://raw.githubusercontent.com/MercuryWorkshop/scramjet/main/assets/scramjet.png" height="200"></p>

<h1 align="center">Scramjet Web Proxy</h1>

A customized fork of the <a href="https://github.com/MercuryWorkshop/scramjet">Scramjet</a> demo application, enhanced with an in-proxy browser toolbar, quick launch shortcuts, recent history, search engine switching, and tab-cloaking utilities.

<a href="https://github.com/MercuryWorkshop/scramjet">Scramjet</a> is an experimental interception-based web proxy designed with security, developer friendliness, and performance in mind. This project is made to evade internet censorship and bypass arbitrary web browser restrictions.

#### Refer to <a href="https://github.com/HeyPuter/browser.js">browser.js</a> for upstream updates outside of bypassing internet censorship.

## Added Features

- **In-Proxy Browser Toolbar**: Back, Forward, Reload, Home, live URL/search bar, Bookmark Current Page, and a Hide/Restore Toolbar toggle for fullscreen browsing.
- **Enhanced Search Bar**: Integrated search engine selector (Google, DuckDuckGo, Bing, Brave, Wikipedia) persisted in `localStorage`, Go button, Clear button, and `/` shortcut to focus the address bar.
- **Quick Launch Shortcuts**: Default shortcuts (DuckDuckGo, Wikipedia, GitHub, Hacker News) plus an **Add Shortcut** modal and per-card remove buttons saved in `localStorage`.
- **Recent History**: Clickable chips for recently visited URLs (up to 8) with a **Clear** button.
- **Stealth & Tab Cloak**: **Stealth Tab** launcher (`about:blank` iframe), **Settings** modal with tab title presets and custom title persistence, and a live proxy status indicator.

## Supported Sites

Scramjet has CAPTCHA support! Some of the popular websites that Scramjet supports include:

- [Google](https://google.com)
- [Twitter](https://twitter.com)
- [Instagram](https://instagram.com)
- [Youtube](https://youtube.com)
- [Spotify](https://spotify.com)
- [Discord](https://discord.com)
- [Reddit](https://reddit.com)
- [GeForce NOW](https://play.geforcenow.com/)

Ensure you are not hosting on a datacenter IP for CAPTCHAs to work reliably along with YouTube. Heavy amounts of traffic will make some sites NOT work on a single IP. Consider rotating IPs or routing through Wireguard using a project like <a href="https://github.com/whyvl/wireproxy">wireproxy</a>.

## Setup / Usage

You will need Node.js 16.x (and above) and Git installed; below is an example for Debian/Ubuntu setup.

```
sudo apt update
sudo apt upgrade
sudo apt install curl git nginx

curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

nvm install 20
nvm use 20

git clone https://github.com/annurr/my-web
cd my-web
```

Install dependencies

```
pnpm install
```

Run the server

```
pnpm start
```

Resources for self-hosting:

- https://github.com/nvm-sh/nvm
- https://docs.titaniumnetwork.org/guides/nginx/
- https://docs.titaniumnetwork.org/guides/vps-hosting/
- https://docs.titaniumnetwork.org/guides/dns-setup/

### HTTP Transport

The example uses [libcurl-transport](https://github.com/MercuryWorkshop/libcurl-transport) to fetch proxied data encrypted.

You may also want to use [epoxy-transport](https://github.com/MercuryWorkshop/epoxy-transport), a different way of fetching encrypted data.

This example also now uses [wisp-js/server](https://www.npmjs.com/package/@mercuryworkshop/wisp-js) instead of the now outdated wisp-server-node. Please note that this can also be replaced with other wisp implementations like [wisp-server-python](https://github.com/MercuryWorkshop/wisp-server-python) which is highly recommended for production.

See the [bare-mux](https://github.com/MercuryWorkshop/bare-mux) documentation for more information.
