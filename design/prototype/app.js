// Hiệu ứng xuất hiện khi cuộn, menu điện thoại và nút lọc của bản mẫu.
(() => {
    const items = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(entries => {
            for (const entry of entries)
                if (entry.isIntersecting) {
                    entry.target.classList.add("in");
                    io.unobserve(entry.target);
                }
        }, { rootMargin: "0px 0px -8% 0px" });
        items.forEach(el => io.observe(el));
    } else items.forEach(el => el.classList.add("in"));

    const toggle = document.querySelector(".menu-toggle");
    toggle?.addEventListener("click", () => {
        const nav = toggle.closest(".nav");
        const open = nav.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
    });

    document.querySelectorAll(".chip, .view-toggle button").forEach(button =>
        button.addEventListener("click", () => {
            const group = button.closest("[data-single]");
            if (group) group.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
            else button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
        }));
})();
