// Danh sách tác giả và giấy phép của ảnh, đọc từ media/credits.json.
fetch("./media/credits.json")
    .then((response) => response.json())
    .then((items) => {
        const link = (url, text) => (/^https:\/\//.test(url) ? `<a href="${escapeText(url)}" target="_blank" rel="noopener">${escapeText(text)}</a>` : escapeText(text));
        document.getElementById("creditList").innerHTML = items
            .map((item) => `<figure><img src="${escapeText(item.file.startsWith("/media/cars/") ? CarUI.thumb(item.file, 480) : item.file)}" alt="" loading="lazy" /><figcaption><strong>${escapeText(item.label || item.title)}</strong>${escapeText(item.author || "Không rõ tác giả")}<br />${link(item.page, "Ảnh gốc")} · ${link(item.licenseUrl, item.license)}</figcaption></figure>`)
            .join("");
    });
