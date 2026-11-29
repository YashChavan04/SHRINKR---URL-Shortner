const form = document.querySelector("#shorten-form"),
    urlInput = document.querySelector("#url-input"),
    customInput = document.querySelector("#custom-input"),
    message = document.querySelector("#form-message"),
    createButton = document.querySelector("#create-button"),
    resultBox = document.querySelector("#result-box"),
    resultUrl = document.querySelector("#result-url"),
    copyResult = document.querySelector("#copy-result"),
    linksBody = document.querySelector("#links-body"),
    mobileLinks = document.querySelector("#mobile-links"),
    searchInput = document.querySelector("#search-input"),
    sortSelect = document.querySelector("#sort-select"),
    toast = document.querySelector("#toast");

let latestShortUrl = "",
    allLinks = [],
    toastTimer;


function showToast(text, type = "success") {
    toast.textContent = text;
    toast.className = `toast show ${type}`;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.className = "toast";
    }, 2600);
}


function escapeHtml(v) {
    return String(v).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}


function displayDate(v) {
    return new Date(v).toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


function shortHost() {
    return window.location.origin;
}


function renderLinks() {
    const q = searchInput.value.trim().toLowerCase();

    let links = allLinks.filter(x =>
        x.originalUrl.toLowerCase().includes(q) ||
        x.code.toLowerCase().includes(q) ||
        (shortHost() + "/" + x.code).toLowerCase().includes(q)
    );

    if (sortSelect.value === "oldest") {
        links.sort((a, b) =>
            new Date(a.createdAt) - new Date(b.createdAt)
        );
    }
    else if (sortSelect.value === "clicks") {
        links.sort((a, b) =>
            b.clicks - a.clicks ||
            new Date(b.createdAt) - new Date(a.createdAt)
        );
    }
    else {
        links.sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        );
    }

    if (!links.length) {
        let msg = allLinks.length
            ? "No links match your search. Try another keyword."
            : "No links yet. Create your first one above ✳";

        linksBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    ${escapeHtml(msg)}
                </td>
            </tr>
        `;

        mobileLinks.innerHTML = "";
        return;
    }

    linksBody.innerHTML = links.map(x => `
        <tr>
            <td class="destination" title="${escapeHtml(x.originalUrl)}">
                ${escapeHtml(x.originalUrl)}
            </td>

            <td>
                <a class="short-link"
                   href="/${encodeURIComponent(x.code)}"
                   target="_blank"
                   rel="noreferrer">
                    ${escapeHtml(shortHost() + "/" + x.code)}
                </a>
            </td>

            <td class="click-count">
                ${x.clicks.toLocaleString()}
            </td>

            <td class="date-cell">
                ${displayDate(x.createdAt)}
            </td>

            <td>
                <button class="delete-button"
                        data-delete="${escapeHtml(x.id)}"
                        aria-label="Delete link">
                    ×
                </button>
            </td>
        </tr>
    `).join("");

    mobileLinks.innerHTML = links.map(x => `
        <article class="mobile-link-card">
            <div class="original">
                ${escapeHtml(x.originalUrl)}
            </div>

            <a class="short"
               href="/${encodeURIComponent(x.code)}"
               target="_blank"
               rel="noreferrer">
                ${escapeHtml(shortHost() + "/" + x.code)}
            </a>

            <div class="meta">
                <span>
                    ${x.clicks} CLICKS · ${displayDate(x.createdAt)}
                </span>

                <button data-delete="${escapeHtml(x.id)}"
                        aria-label="Delete link">
                    Delete
                </button>
            </div>
        </article>
    `).join("");
}


async function loadLinks() {
    try {
        let r = await fetch("/api/links");

        if (!r.ok) {
            throw Error("Could not load links.");
        }

        allLinks = await r.json();

        document.querySelector("#total-links").textContent =
            allLinks.length;

        document.querySelector("#total-clicks").textContent =
            allLinks.reduce((s, x) => s + x.clicks, 0).toLocaleString();

        renderLinks();
    }
    catch (e) {
        linksBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    ${escapeHtml(e.message)}
                </td>
            </tr>
        `;
    }
}


form.addEventListener("submit", async e => {
    e.preventDefault();

    message.textContent = "";
    message.className = "form-message";

    resultBox.hidden = true;

    createButton.disabled = true;
    createButton.querySelector("span").textContent = "Creating...";

    try {
        let r = await fetch("/api/shorten", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                url: urlInput.value,
                customCode: customInput.value
            })
        });

        let d = await r.json();

        if (!r.ok) {
            throw Error(d.error || "Something went wrong.");
        }

        latestShortUrl = d.shortUrl;

        resultUrl.textContent = latestShortUrl;
        resultBox.hidden = false;

        message.textContent = "Your new link is ready.";
        message.classList.add("success");

        urlInput.value = "";
        customInput.value = "";

        await loadLinks();

        showToast("Short link created successfully.");
    }
    catch (e) {
        message.textContent = e.message;
        showToast(e.message, "error");
    }
    finally {
        createButton.disabled = false;
        createButton.querySelector("span").textContent = "Make it shorter";
    }
});


copyResult.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(latestShortUrl);

        copyResult.textContent = "Copied ✓";

        showToast("Short link copied to clipboard.");

        setTimeout(() => {
            copyResult.textContent = "Copy ↗";
        }, 1600);
    }
    catch {
        showToast("Could not copy the link. Please copy it manually.", "error");
    }
});


document.addEventListener("click", async e => {
    let b = e.target.closest("[data-delete]");

    if (!b) {
        return;
    }

    if (!confirm("Delete this short link? Its redirect will stop working.")) {
        return;
    }

    try {
        let r = await fetch(`/api/links/${encodeURIComponent(b.dataset.delete)}`, {
            method: "DELETE"
        });

        let d = await r.json();

        if (!r.ok) {
            throw Error(d.error || "Could not delete link.");
        }

        await loadLinks();

        showToast("Link deleted.");
    }
    catch (err) {
        showToast(err.message, "error");
    }
});


searchInput.addEventListener("input", renderLinks);

sortSelect.addEventListener("change", renderLinks);

document.querySelector("#refresh-button").addEventListener("click", loadLinks);

loadLinks();