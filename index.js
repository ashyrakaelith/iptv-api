const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

const PLAYLIST_URL =
    "https://iptv-org.github.io/iptv/index.m3u";

let channels = [];
let lastUpdate = null;

// ----------------------------
// Load Playlist
// ----------------------------
async function loadChannels() {
    try {
        console.log("📡 Loading IPTV playlist...");

        const { data } = await axios.get(
            PLAYLIST_URL,
            {
                timeout: 30000,
                headers: {
                    "User-Agent": "Mozilla/5.0"
                }
            }
        );

        const lines = data.split("\n");

        const parsedChannels = [];

        let current = null;
        let id = 1;

        for (const line of lines) {

            const trimmed = line.trim();

            if (!trimmed) continue;

            if (trimmed.startsWith("#EXTINF:")) {

                const name =
                    trimmed.includes(",")
                        ? trimmed.split(",").pop().trim()
                        : "Unknown";

                const logo =
                    trimmed.match(
                        /tvg-logo="([^"]*)"/
                    )?.[1] || "";

                const country =
                    trimmed.match(
                        /tvg-country="([^"]*)"/
                    )?.[1] || "";

                const language =
                    trimmed.match(
                        /tvg-language="([^"]*)"/
                    )?.[1] || "";

                const category =
                    trimmed.match(
                        /group-title="([^"]*)"/
                    )?.[1] || "";

                current = {
                    id: id++,
                    name,
                    logo,
                    country,
                    language,
                    category
                };

            } else if (
                current &&
                !trimmed.startsWith("#")
            ) {

                current.url = trimmed;

                parsedChannels.push(current);

                current = null;
            }
        }

        channels = parsedChannels;
        lastUpdate = new Date();

        console.log(
            `✅ Loaded ${channels.length} channels`
        );

    } catch (err) {
        console.error(
            "❌ Playlist Error:",
            err.message
        );
    }
}

// Initial Load
loadChannels();

// Refresh every 6 hours
setInterval(
    loadChannels,
    6 * 60 * 60 * 1000
);

// ----------------------------
// Home
// ----------------------------
app.get("/", (req, res) => {
    res.json({
        success: true,
        name: "IPTV API",
        version: "1.0.0",
        channels: channels.length,
        updated: lastUpdate,
        endpoints: {
            all: "/api/channels",
            search: "/api/search?q=bbc",
            channel: "/api/channel/1",
            category: "/api/category/news",
            country: "/api/country/us",
            random: "/api/random",
            stats: "/api/stats"
        }
    });
});

// ----------------------------
// All Channels + Pagination
// ----------------------------
app.get("/api/channels", (req, res) => {

    const page =
        parseInt(req.query.page) || 1;

    const limit =
        parseInt(req.query.limit) || 50;

    const start =
        (page - 1) * limit;

    const end =
        start + limit;

    const data =
        channels.slice(start, end);

    res.json({
        success: true,
        page,
        limit,
        total: channels.length,
        pages: Math.ceil(
            channels.length / limit
        ),
        data
    });
});

// ----------------------------
// Search
// ----------------------------
app.get("/api/search", (req, res) => {

    const q =
        (req.query.q || "")
            .toLowerCase();

    const results =
        channels.filter(c =>
            c.name
                .toLowerCase()
                .includes(q)
        );

    res.json({
        success: true,
        count: results.length,
        data: results
    });
});

// ----------------------------
// Channel By ID
// ----------------------------
app.get("/api/channel/:id", (req, res) => {

    const id =
        Number(req.params.id);

    const channel =
        channels.find(
            c => c.id === id
        );

    if (!channel) {
        return res.status(404).json({
            success: false,
            message:
                "Channel not found"
        });
    }

    res.json({
        success: true,
        data: channel
    });
});

// ----------------------------
// Category
// ----------------------------
app.get(
    "/api/category/:name",
    (req, res) => {

        const category =
            req.params.name
                .toLowerCase();

        const results =
            channels.filter(c =>
                (
                    c.category || ""
                )
                    .toLowerCase()
                    .includes(category)
            );

        res.json({
            success: true,
            count: results.length,
            data: results
        });
    }
);

// ----------------------------
// Country
// ----------------------------
app.get(
    "/api/country/:code",
    (req, res) => {

        const code =
            req.params.code
                .toLowerCase();

        const results =
            channels.filter(c =>
                (
                    c.country || ""
                )
                    .toLowerCase()
                    .includes(code)
            );

        res.json({
            success: true,
            count: results.length,
            data: results
        });
    }
);

// ----------------------------
// Random Channel
// ----------------------------
app.get(
    "/api/random",
    (req, res) => {

        const random =
            channels[
                Math.floor(
                    Math.random() *
                    channels.length
                )
            ];

        res.json({
            success: true,
            data: random
        });
    }
);

// ----------------------------
// Stats
// ----------------------------
app.get(
    "/api/stats",
    (req, res) => {

        const countries =
            new Set(
                channels.map(
                    c => c.country
                )
            );

        const categories =
            new Set(
                channels.map(
                    c => c.category
                )
            );

        res.json({
            success: true,
            channels:
                channels.length,
            countries:
                countries.size,
            categories:
                categories.size,
            updated:
                lastUpdate
        });
    }
);

// ----------------------------
// Manual Reload
// ----------------------------
app.get(
    "/api/reload",
    async (req, res) => {

        await loadChannels();

        res.json({
            success: true,
            channels:
                channels.length,
            updated:
                lastUpdate
        });
    }
);

// ----------------------------
// Start Server
// ----------------------------
const PORT =
    process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(
        `🚀 IPTV API running on port ${PORT}`
    );
});