
/* SKILLLOOP PHASE 7 — NOTIFICATIONS */

(() => {
  "use strict";

  const supabase = window.skillLoopSupabase;

  if (!supabase) {
    console.error("SkillLoop: Supabase client not found.");
    return;
  }

  let currentUser = null;
  let notificationChannel = null;
  let notifications = [];
  let panelOpen = false;

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  function addStyles() {
    if (document.getElementById("skillloopNotificationStyles")) return;

    const style = document.createElement("style");
    style.id = "skillloopNotificationStyles";

    style.textContent = `
      .notification-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }

      .notification-bell {
        position: relative;
        width: 40px;
        height: 40px;
        border: 1px solid var(--border);
        border-radius: 50%;
        background: var(--surface);
        color: var(--text);
        font-size: 19px;
        cursor: pointer;
        display: grid;
        place-items: center;
      }

      .notification-bell:hover,
      .notification-bell[aria-expanded="true"] {
        border-color: var(--accent);
        color: var(--accent);
      }

      .notification-count {
        position: absolute;
        right: -5px;
        top: -5px;
        min-width: 18px;
        height: 18px;
        padding: 0 4px;
        border-radius: 20px;
        background: var(--accent);
        color: var(--accent-ink);
        font-size: 10px;
        font-weight: 800;
        display: grid;
        place-items: center;
        border: 2px solid var(--bg);
      }

      .notification-count[hidden],
      .notification-panel[hidden] {
        display: none;
      }

      .notification-panel {
        position: absolute;
        right: 0;
        top: 51px;
        width: min(360px, calc(100vw - 32px));
        max-height: 470px;
        overflow: hidden;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 15px;
        box-shadow: var(--shadow);
        z-index: 100;
        display: flex;
        flex-direction: column;
      }

      .notification-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 16px;
        border-bottom: 1px solid var(--border);
      }

      .notification-panel-head strong {
        font: 600 15px 'Space Grotesk', sans-serif;
      }

      .notification-panel-head button {
        border: 0;
        background: none;
        color: var(--accent);
        font-size: 10px;
        font-weight: 700;
        cursor: pointer;
      }

      .notification-list {
        overflow-y: auto;
        max-height: 390px;
      }

      .notification-item {
        padding: 14px 16px;
        border-bottom: 1px solid var(--border);
        display: grid;
        grid-template-columns: 9px 1fr;
        gap: 10px;
      }

      .notification-item.unread {
        background: color-mix(in srgb, var(--accent) 7%, transparent);
      }

      .notification-dot {
        width: 7px;
        height: 7px;
        margin-top: 5px;
        border-radius: 50%;
        background: var(--accent);
      }

      .notification-item.read .notification-dot {
        background: transparent;
        border: 1px solid var(--border);
      }

      .notification-item strong {
        display: block;
        font-size: 12px;
        margin-bottom: 4px;
        color: var(--text);
      }

      .notification-item p {
        font-size: 11px;
        line-height: 1.5;
        color: var(--muted);
        overflow-wrap: anywhere;
      }

      .notification-item time {
        display: block;
        font-size: 9px;
        color: var(--muted);
        margin-top: 7px;
      }

      .notification-empty {
        padding: 28px 16px;
        text-align: center;
        color: var(--muted);
        font-size: 12px;
      }

      .notification-error {
        padding: 14px;
        color: #d97777;
        font-size: 11px;
      }

      @media(max-width:650px) {
        .notification-panel {
          position: fixed;
          top: 75px;
          right: 12px;
          width: calc(100vw - 24px);
          max-height: 70vh;
        }

        .notification-list {
          max-height: calc(70vh - 65px);
        }
      }
    `;

    document.head.appendChild(style);
  }

  function createUI() {
    if (document.getElementById("notificationWrap")) return;

    const navActions = document.querySelector(".nav-actions");
    if (!navActions) return;

    const wrap = document.createElement("div");
    wrap.className = "notification-wrap";
    wrap.id = "notificationWrap";

    wrap.innerHTML = `
      <button
        type="button"
        class="notification-bell"
        id="notificationBell"
        aria-label="Notifications"
        aria-expanded="false"
        title="Notifications"
      >
        ♧
        <span
          class="notification-count"
          id="notificationCount"
          hidden
        >0</span>
      </button>

      <section
        class="notification-panel"
        id="notificationPanel"
        aria-label="Notifications"
        hidden
      >
        <div class="notification-panel-head">
          <strong>Notifications</strong>
          <button type="button" id="markAllNotifications">
            Mark all as read
          </button>
        </div>

        <div class="notification-list" id="notificationList">
          <div class="notification-empty">
            Log in to see notifications.
          </div>
        </div>
      </section>
    `;

    const themeButton = document.getElementById("themeToggle");

    navActions.insertBefore(
      wrap,
      themeButton ? themeButton.nextSibling : navActions.firstChild
    );

    document.getElementById("notificationBell")
      .addEventListener("click", async () => {
        panelOpen = !panelOpen;

        document.getElementById("notificationPanel").hidden = !panelOpen;

        document.getElementById("notificationBell")
          .setAttribute("aria-expanded", String(panelOpen));

        if (panelOpen) await loadNotifications();
      });

    document.getElementById("markAllNotifications")
      .addEventListener("click", markAllAsRead);

    document.addEventListener("click", event => {
      const root = document.getElementById("notificationWrap");

      if (root && !root.contains(event.target) && panelOpen) {
        panelOpen = false;
        document.getElementById("notificationPanel").hidden = true;
        document.getElementById("notificationBell")
          .setAttribute("aria-expanded", "false");
      }
    });

    document.getElementById("notificationList")
      .addEventListener("click", async event => {
        const item = event.target.closest("[data-notification-id]");

        if (!item || !currentUser) return;

        const notification = notifications.find(
          row => row.id === item.dataset.notificationId
        );

        if (!notification || notification.is_read) return;

        const { error } = await supabase
          .from("skill_notifications")
          .update({ is_read: true })
          .eq("id", notification.id)
          .eq("user_id", currentUser.id);

        if (error) {
          showError(error.message);
          return;
        }

        await loadNotifications();
      });
  }

  function relativeTime(value) {
    const date = new Date(value);
    const seconds = Math.max(
      0,
      Math.floor((Date.now() - date.getTime()) / 1000)
    );

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

    return date.toLocaleDateString([], {
      day: "numeric",
      month: "short"
    });
  }

  function updateCount() {
    const count = notifications.filter(item => !item.is_read).length;
    const badge = document.getElementById("notificationCount");

    if (!badge) return;

    badge.textContent = count > 99 ? "99+" : String(count);
    badge.hidden = count === 0;
  }

  function renderNotifications() {
    const list = document.getElementById("notificationList");
    if (!list) return;

    if (!notifications.length) {
      list.innerHTML = `
        <div class="notification-empty">
          You’re all caught up. No notifications yet.
        </div>
      `;
      updateCount();
      return;
    }

    list.innerHTML = notifications.map(item => `
      <article
        class="notification-item ${item.is_read ? "read" : "unread"}"
        data-notification-id="${escapeHTML(item.id)}"
      >
        <span class="notification-dot"></span>

        <div>
          <strong>${escapeHTML(item.title)}</strong>
          <p>${escapeHTML(item.message)}</p>
          <time>${escapeHTML(relativeTime(item.created_at))}</time>
        </div>
      </article>
    `).join("");

    updateCount();
  }

  function showError(message) {
    const list = document.getElementById("notificationList");

    if (list) {
      list.innerHTML = `
        <div class="notification-error">
          Could not load notifications: ${escapeHTML(message)}
        </div>
      `;
    }
  }

  async function loadNotifications() {
    if (!currentUser) return;

    const { data, error } = await supabase
      .from("skill_notifications")
      .select("id,type,title,message,is_read,created_at")
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      console.error("Notification loading failed:", error);
      showError(error.message);
      return;
    }

    notifications = data || [];
    renderNotifications();
  }

  async function markAllAsRead() {
    if (!currentUser) return;

    const { error } = await supabase
      .from("skill_notifications")
      .update({ is_read: true })
      .eq("user_id", currentUser.id)
      .eq("is_read", false);

    if (error) {
      console.error("Mark all as read failed:", error);
      showError(error.message);
      return;
    }

    await loadNotifications();
  }

  async function stopRealtime() {
    if (notificationChannel) {
      await supabase.removeChannel(notificationChannel);
      notificationChannel = null;
    }
  }

  async function startForUser(user) {
    if (currentUser?.id === user?.id) {
      await loadNotifications();
      return;
    }

    // Set this before any await, so a second login event sees the same user.
    currentUser = user || null;
    await stopRealtime();
    notifications = [];
    updateCount();

    const list = document.getElementById("notificationList");

    if (!currentUser) {
      if (list) {
        list.innerHTML = `
          <div class="notification-empty">
            Log in to see notifications.
          </div>
        `;
      }
      return;
    }

    await loadNotifications();

    // The user may have changed, or a channel started, while loading.
    if (!currentUser || currentUser.id !== user.id || notificationChannel) return;

    notificationChannel = supabase
      .channel(`skillloop-notifications-${currentUser.id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "skill_notifications",
        filter: `user_id=eq.${currentUser.id}`
      }, async () => {
        await loadNotifications();
      })
      .subscribe();
  }

  function initialize() {
    addStyles();
    createUI();

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error(error);
      startForUser(data?.session?.user || null);
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      startForUser(session?.user || null);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true
    });
  } else {
    initialize();
  }
})();
