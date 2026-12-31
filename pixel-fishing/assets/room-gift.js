(function (root) {
  "use strict";

  const MAX_COIN_SEND = 25000;
  const MAX_BAIT_SEND = 99;
  const MAX_MSG_LEN = 60;
  const SEND_COOLDOWN_MS = 1500;
  const RETRY_MS = 6000;
  const MAX_OUTBOX = 60;
  const MAX_INBOX = 200;
  const OUTBOX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const COIN_PRESETS = [50, 100, 500, 1000, 5000];
  const QTY_PRESETS = [1, 5, 10];

  const TEXT = {
    en: {
      btn: "Send gift",
      title: "🎁 Send Gift",
      to: "Choose player",
      alone: "No other players in the room right now.",
      tabCoin: "🪙 Coins",
      tabBait: "🪱 Bait",
      amount: "Coins to send",
      after: "Left: {n}",
      noBait: "You don't have any special bait to gift yet. Buy some in the Shop!",
      qty: "Quantity",
      msgPlaceholder: "Short note (optional)",
      sendCoin: "Send 🪙 {n}",
      sendBait: "Send {icon} {name} ×{n}",
      pending: "{n} gift(s) waiting for delivery…",
      note: "Gifts are sent directly to players in this Free4Talk room. Unreceived gifts retry automatically when they are here.",
      sentCoin: "Sent 🪙 {n}!",
      sentBait: "Sent {icon} {name} ×{n}!",
      gotCoin: "sent you 🪙 {n}!",
      gotBait: "sent you {icon} {name} ×{n}!",
      roomCoin: "sent 🪙 {n} to",
      roomBait: "sent {icon} {name} ×{n} to",
      errAlone: "Pick a player in the room first.",
      errCoin: "Enter a valid amount (1–{max}).",
      errFunds: "Not enough coins.",
      errBait: "Not enough bait.",
      errSlow: "Wait a moment before sending again.",
      errLeft: "That player is no longer in the room.",
      tipTag: "Click to send a gift",
    },
    vi: {
      btn: "Tặng quà",
      title: "🎁 Tặng quà",
      to: "Chọn người nhận",
      alone: "Hiện không có người chơi khác trong phòng.",
      tabCoin: "🪙 Xu",
      tabBait: "🪱 Mồi",
      amount: "Số xu tặng",
      after: "Còn: {n}",
      noBait: "Bạn chưa có mồi đặc biệt để tặng. Hãy mua thêm ở Cửa hàng!",
      qty: "Số lượng",
      msgPlaceholder: "Lời nhắn ngắn (không bắt buộc)",
      sendCoin: "Tặng 🪙 {n}",
      sendBait: "Tặng {icon} {name} ×{n}",
      pending: "Có {n} quà đang chờ người nhận online…",
      note: "Quà gửi thẳng cho người chơi trong phòng Free4Talk này. Quà chưa nhận sẽ tự gửi lại khi họ vào phòng.",
      sentCoin: "Đã tặng 🪙 {n}!",
      sentBait: "Đã tặng {icon} {name} ×{n}!",
      gotCoin: "đã tặng bạn 🪙 {n}!",
      gotBait: "đã tặng bạn {icon} {name} ×{n}!",
      roomCoin: "đã tặng 🪙 {n} cho",
      roomBait: "đã tặng {icon} {name} ×{n} cho",
      errAlone: "Hãy chọn một người chơi trong phòng.",
      errCoin: "Nhập số xu hợp lệ (1–{max}).",
      errFunds: "Không đủ xu.",
      errBait: "Không đủ mồi.",
      errSlow: "Chờ một chút rồi gửi tiếp nhé.",
      errLeft: "Người chơi đó đã rời phòng.",
      tipTag: "Bấm để tặng quà",
    },
    id: {
      btn: "Kirim hadiah",
      title: "🎁 Kirim Hadiah",
      to: "Pilih pemain",
      alone: "Belum ada pemain lain di ruangan saat ini.",
      tabCoin: "🪙 Koin",
      tabBait: "🪱 Umpan",
      amount: "Jumlah koin",
      after: "Sisa: {n}",
      noBait: "Kamu belum punya umpan spesial untuk dihadiahkan. Beli di Toko!",
      qty: "Jumlah",
      msgPlaceholder: "Pesan singkat (opsional)",
      sendCoin: "Kirim 🪙 {n}",
      sendBait: "Kirim {icon} {name} ×{n}",
      pending: "{n} hadiah menunggu diterima…",
      note: "Hadiah dikirim langsung ke pemain di ruangan Free4Talk ini. Hadiah yang belum diterima akan dikirim ulang otomatis.",
      sentCoin: "Berhasil mengirim 🪙 {n}!",
      sentBait: "Berhasil mengirim {icon} {name} ×{n}!",
      gotCoin: "mengirimimu 🪙 {n}!",
      gotBait: "mengirimimu {icon} {name} ×{n}!",
      roomCoin: "mengirim 🪙 {n} ke",
      roomBait: "mengirim {icon} {name} ×{n} ke",
      errAlone: "Pilih pemain di ruangan terlebih dahulu.",
      errCoin: "Masukkan jumlah yang valid (1–{max}).",
      errFunds: "Koin tidak cukup.",
      errBait: "Umpan tidak cukup.",
      errSlow: "Tunggu sebentar sebelum mengirim lagi.",
      errLeft: "Pemain itu sudah keluar dari ruangan.",
      tipTag: "Ketuk untuk kirim hadiah",
    },
  };

  function cleanMsg(v) {
    if (typeof v !== "string") return "";
    return v.replace(/[\r\n\t]+/g, " ").trim().slice(0, MAX_MSG_LEN);
  }

  function makeId() {
    let r = "";
    try {
      const a = new Uint32Array(2);
      crypto.getRandomValues(a);
      r = a[0].toString(36) + a[1].toString(36);
    } catch {
      r = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    return "rg-" + Date.now().toString(36) + "-" + r.slice(0, 10);
  }

  function create(opt) {
    const {
      K,
      ss,
      PF,
      getLang,
      fmtNum,
      fmtShort,
      pickName,
      nameNode,
      save,
      saveNow,
      addCoins,
      checkShort,
      showNeedShort,
      renderGame,
      isMini,
      closeOthers,
      coinSfx,
      legendSfx,
      clickSfx,
      lostSfx,
      getTagEl,
      getTagLayer,
    } = opt;

    const $ = K.$;
    const el = K.el;
    const modal = $("#rg-modal");
    const btn = $("#rg-btn");

    let isOpen = false;
    let tab = "coin";
    let targetId = "";
    let coinAmt = 100;
    let baitId = "";
    let baitQty = 1;
    let note = "";
    let lastSendAt = 0;
    let lastRetryAt = 0;
    const showLast = {};
    let popTimer = 0;

    function tr(key, vars) {
      const lang = getLang();
      const dict = TEXT[lang] || TEXT.en;
      const raw = dict[key] != null ? dict[key] : TEXT.en[key] || key;
      if (!vars) return raw;
      return String(raw).replace(/\{(\w+)\}/g, (_, k) =>
        vars[k] != null ? String(vars[k]) : "{" + k + "}"
      );
    }

    function ensureStore() {
      if (!Array.isArray(save.rgOut)) save.rgOut = [];
      if (!Array.isArray(save.rgIn)) save.rgIn = [];
      const now = Date.now();
      const before = save.rgOut.length;
      save.rgOut = save.rgOut
        .filter((x) => x && typeof x.id === "string" && x.to && now - (x.t || 0) < OUTBOX_TTL_MS)
        .slice(-MAX_OUTBOX);
      if (save.rgOut.length !== before) saveNow();
    }

    function otherIds() {
      return ss.allIds().filter((id) => id && id !== ss.me.id);
    }

    function giftableBaits() {
      return PF.BAITS.filter((b) => b.id !== "giun" && (save.baits[b.id] || 0) > 0);
    }

    function syncBtn() {
      if (!btn) return;
      const label = tr("btn");
      btn.title = label;
      btn.setAttribute("aria-label", label);
    }

    function validPayload(p) {
      if (!p || typeof p !== "object") return null;
      if (typeof p.id !== "string" || !p.id || p.id.length > 64) return null;
      const msg = cleanMsg(p.msg);
      if (p.kind === "coin") {
        const amount = Math.floor(Number(p.amount));
        if (!Number.isFinite(amount) || amount < 1 || amount > MAX_COIN_SEND) return null;
        return { id: p.id, kind: "coin", amount, msg };
      }
      if (p.kind === "bait") {
        const bait = typeof p.baitId === "string" && PF.BAIT[p.baitId];
        const amount = Math.floor(Number(p.amount));
        if (!bait || bait.id === "giun") return null;
        if (!Number.isFinite(amount) || amount < 1 || amount > MAX_BAIT_SEND) return null;
        return { id: p.id, kind: "bait", baitId: bait.id, amount, msg };
      }
      return null;
    }

    function spawnFloat(id, text) {
      if (isMini() || !getTagEl || !getTagLayer) return;
      const tag = getTagEl(id);
      const layer = getTagLayer();
      if (!tag || !layer) return;
      const m = tag.style.transform.match(/translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/);
      const x = m ? Number(m[1]) : 0;
      const y = m ? Number(m[2]) - 26 : 60;
      if (!x) return;
      const node = el("div", "rg-float", text);
      node.style.left = Math.round(x) + "px";
      node.style.top = Math.round(y) + "px";
      layer.append(node);
      setTimeout(() => node.remove(), 2500);
    }

    function showBanner(fromId, toId, info) {
      if (isMini()) return;
      const old = document.getElementById("rg-pop");
      if (old) old.remove();
      clearTimeout(popTimer);

      const isForMe = toId === ss.me.id;
      const box = el("div", isForMe ? "me" : "");
      box.id = "rg-pop";

      const line = el("div", "rg-pline");
      const fromWrap = el("span", "rg-pw");
      fromWrap.append(nameNode(fromId, 13.5, "#ffd27a", "center"));

      const amtText =
        info.kind === "coin"
          ? `🪙 ${fmtNum(info.amount)}`
          : `${PF.BAIT[info.baitId].icon} ${pickName(PF.BAIT[info.baitId].n)} ×${info.amount}`;

      if (isForMe) {
        const key = info.kind === "coin" ? "gotCoin" : "gotBait";
        const text = tr(
          key,
          info.kind === "coin"
            ? { n: fmtNum(info.amount) }
            : {
                icon: PF.BAIT[info.baitId].icon,
                name: pickName(PF.BAIT[info.baitId].n),
                n: info.amount,
              }
        );
        line.append("🎁 ", fromWrap, el("span", "rg-pamt", text));
      } else {
        const toWrap = el("span", "rg-pw");
        toWrap.append(nameNode(toId, 13.5, "#ffd27a", "center"));
        const key = info.kind === "coin" ? "roomCoin" : "roomBait";
        const text = tr(
          key,
          info.kind === "coin"
            ? { n: fmtNum(info.amount) }
            : {
                icon: PF.BAIT[info.baitId].icon,
                name: pickName(PF.BAIT[info.baitId].n),
                n: info.amount,
              }
        );
        line.append("🎁 ", fromWrap, el("span", null, text), toWrap);
      }

      box.append(line);
      if (info.msg) {
        box.append(el("div", "rg-pmsg", `“${info.msg}”`));
      }
      document.body.append(box);
      spawnFloat(toId, `+${amtText}`);
      popTimer = setTimeout(() => {
        if (box.parentNode) box.remove();
      }, isForMe ? 5000 : 3800);
    }

    function sendOutboxItem(item) {
      const msg = {
        t: "RGIFT",
        id: item.id,
        kind: item.kind,
        amount: item.amount,
        msg: item.msg || "",
      };
      if (item.kind === "bait") msg.baitId = item.baitId;
      ss.send(item.to, msg);
    }

    function flushOutbox(force) {
      ensureStore();
      if (!ss.started || !save.rgOut.length) return;
      const now = Date.now();
      if (!force && now - lastRetryAt < RETRY_MS) return;
      lastRetryAt = now;
      const present = new Set(otherIds());
      for (const item of save.rgOut) {
        if (present.has(item.to)) {
          sendOutboxItem(item);
        }
      }
    }

    function onMessage(from, data) {
      if (!data || typeof data.t !== "string") return false;
      if (data.t === "RGACK") {
        if (typeof data.id !== "string") return true;
        ensureStore();
        const prev = save.rgOut.length;
        save.rgOut = save.rgOut.filter((x) => !(x.id === data.id && x.to === from));
        if (save.rgOut.length !== prev) {
          saveNow();
          if (isOpen) render();
        }
        return true;
      }

      if (data.t === "RGIFT") {
        if (!from || from === ss.me.id) return true;
        const info = validPayload(data);
        if (!info) return true;
        ss.send(from, { t: "RGACK", id: info.id });
        ensureStore();
        if (save.rgIn.includes(info.id)) return true;

        save.rgIn.push(info.id);
        if (save.rgIn.length > MAX_INBOX) save.rgIn = save.rgIn.slice(-MAX_INBOX);

        if (info.kind === "coin") {
          addCoins(info.amount);
        } else {
          save.baits[info.baitId] = (save.baits[info.baitId] || 0) + info.amount;
          saveNow();
          renderGame();
        }

        if (!isMini()) {
          legendSfx();
          K.confetti(70);
          showBanner(from, ss.me.id, info);
        }
        if (isOpen) render();
        return true;
      }

      if (data.t === "RGSHOW") {
        if (!from || from === ss.me.id) return true;
        const now = Date.now();
        if (now - (showLast[from] || 0) < SEND_COOLDOWN_MS * 0.8) return true;
        const to = typeof data.to === "string" ? data.to : "";
        if (!to || to === from || to === ss.me.id || !ss.allIds().includes(to)) return true;
        const info = validPayload({ ...data, id: data.id || "show" });
        if (!info) return true;
        showLast[from] = now;
        if (!isMini()) {
          K.confetti(28);
          showBanner(from, to, info);
        }
        return true;
      }

      return false;
    }

    function doSend() {
      const peers = otherIds();
      if (!targetId || !peers.includes(targetId)) {
        lostSfx();
        K.toast(tr(peers.length ? "errLeft" : "errAlone"), "bad");
        render();
        return;
      }
      const now = Date.now();
      if (now - lastSendAt < SEND_COOLDOWN_MS) {
        K.toast(tr("errSlow"), "bad");
        return;
      }

      const clean = cleanMsg(note);
      let item = null;

      if (tab === "coin") {
        const amt = Math.floor(Number(coinAmt));
        if (!Number.isFinite(amt) || amt < 1 || amt > MAX_COIN_SEND) {
          lostSfx();
          K.toast(tr("errCoin", { max: fmtNum(MAX_COIN_SEND) }), "bad");
          return;
        }
        if ((save.c || 0) < amt) {
          lostSfx();
          K.toast(tr("errFunds"), "bad");
          return;
        }
        if (checkShort && checkShort(amt) > 0) {
          lostSfx();
          close();
          showNeedShort(amt, [`🪙 ${fmtNum(amt)}`, `🪙 ${fmtNum(amt)}`, `🪙 ${fmtNum(amt)}`]);
          return;
        }
        if (save.cd) save.ns = (save.ns || 0) + amt;
        addCoins(-amt);
        item = { id: makeId(), to: targetId, kind: "coin", amount: amt, msg: clean, t: now };
        K.toast(tr("sentCoin", { n: fmtNum(amt) }), "info");
      } else {
        const bait = PF.BAIT[baitId];
        const owned = bait && bait.id !== "giun" ? save.baits[bait.id] || 0 : 0;
        const qty = Math.floor(Number(baitQty));
        if (!bait || owned < 1 || !Number.isFinite(qty) || qty < 1 || qty > Math.min(owned, MAX_BAIT_SEND)) {
          lostSfx();
          K.toast(tr("errBait"), "bad");
          return;
        }
        save.baits[bait.id] = owned - qty;
        if (save.baits[bait.id] <= 0) delete save.baits[bait.id];
        saveNow();
        renderGame();
        item = {
          id: makeId(),
          to: targetId,
          kind: "bait",
          baitId: bait.id,
          amount: qty,
          msg: clean,
          t: now,
        };
        K.toast(tr("sentBait", { icon: bait.icon, name: pickName(bait.n), n: qty }), "info");
      }

      lastSendAt = now;
      ensureStore();
      save.rgOut.push(item);
      if (save.rgOut.length > MAX_OUTBOX) save.rgOut = save.rgOut.slice(-MAX_OUTBOX);
      saveNow();

      sendOutboxItem(item);
      ss.broadcast({
        t: "RGSHOW",
        to: item.to,
        kind: item.kind,
        amount: item.amount,
        ...(item.baitId ? { baitId: item.baitId } : {}),
        msg: item.msg,
      });

      coinSfx();
      spawnFloat(
        item.to,
        item.kind === "coin"
          ? `+🪙 ${fmtNum(item.amount)}`
          : `+${PF.BAIT[item.baitId].icon} ×${item.amount}`
      );
      note = "";
      if (tab === "coin" && coinAmt > save.c && save.c > 0) {
        coinAmt = Math.min(coinAmt, save.c);
      }
      render();
    }

    function render() {
      if (!modal || !isOpen) return;
      ensureStore();
      const panel = modal.querySelector(".panel");
      if (!panel) return;

      const peers = otherIds();
      if (targetId && !peers.includes(targetId)) targetId = "";
      if (!targetId && peers.length) targetId = peers[0];

      const baits = giftableBaits();
      if (baitId && !baits.some((b) => b.id === baitId)) baitId = "";
      if (!baitId && baits.length) baitId = baits[0].id;

      // Header
      const head = el("div", "rg-h");
      const xbtn = el("button", "xbtn", "✕");
      xbtn.type = "button";
      xbtn.onclick = () => {
        clickSfx();
        close();
      };
      head.append(
        el("h2", null, tr("title")),
        el("span", "rg-bal num", `🪙 ${fmtShort(save.c || 0)}`),
        xbtn
      );

      // Body
      const body = el("div", "rg-body");
      body.append(el("p", "rg-label", tr("to")));

      if (!peers.length) {
        body.append(el("div", "rg-empty", tr("alone")));
      } else {
        const list = el("div", "rg-peers");
        for (const id of peers) {
          const card = el("button", "rg-peer" + (id === targetId ? " on" : ""));
          card.type = "button";
          const nw = el("span", "rg-pn");
          nw.append(nameNode(id, 13.5, "#f6f8ff", "left"));
          card.append(K.avatarFrame(opt.f4t, id, 30), nw);
          card.onclick = () => {
            clickSfx();
            targetId = id;
            render();
          };
          list.append(card);
        }
        body.append(list);
      }

      // Tabs
      const tabs = el("div", "tabs");
      const tCoin = el("button", "tab" + (tab === "coin" ? " on" : ""), tr("tabCoin"));
      tCoin.type = "button";
      tCoin.onclick = () => {
        clickSfx();
        tab = "coin";
        render();
      };
      const tBait = el("button", "tab" + (tab === "bait" ? " on" : ""), tr("tabBait"));
      tBait.type = "button";
      tBait.onclick = () => {
        clickSfx();
        tab = "bait";
        render();
      };
      tabs.append(tCoin, tBait);
      body.append(tabs);

      let sendBtn = null;
      const updateSendState = () => {
        if (!sendBtn) return;
        const hasPeer = !!targetId && peers.includes(targetId);
        if (tab === "coin") {
          const amt = Math.floor(Number(coinAmt));
          const ok = hasPeer && Number.isFinite(amt) && amt >= 1 && amt <= Math.min(save.c || 0, MAX_COIN_SEND);
          sendBtn.disabled = !ok;
          sendBtn.textContent = tr("sendCoin", { n: fmtNum(Math.max(0, Number.isFinite(amt) ? amt : 0)) });
        } else {
          const bait = PF.BAIT[baitId];
          const owned = bait ? save.baits[bait.id] || 0 : 0;
          const qty = Math.floor(Number(baitQty));
          const ok = hasPeer && !!bait && owned >= 1 && Number.isFinite(qty) && qty >= 1 && qty <= Math.min(owned, MAX_BAIT_SEND);
          sendBtn.disabled = !ok;
          sendBtn.textContent = bait
            ? tr("sendBait", { icon: bait.icon, name: pickName(bait.n), n: Math.max(1, Number.isFinite(qty) ? qty : 1) })
            : tr("tabBait");
        }
      };

      if (tab === "coin") {
        body.append(el("p", "rg-label", tr("amount")));
        const presets = el("div", "rg-presets");
        const preButtons = [];
        const input = el("input");
        const after = el("span", "rg-after num");

        const syncCoinUI = () => {
          const amt = Math.floor(Number(coinAmt));
          const val = Number.isFinite(amt) ? amt : 0;
          after.textContent = tr("after", { n: fmtNum(Math.max(0, (save.c || 0) - val)) });
          preButtons.forEach(({ b, v }) => b.classList.toggle("on", val === v));
          updateSendState();
        };

        for (const v of COIN_PRESETS) {
          const b = el("button", "rg-pre num" + (coinAmt === v ? " on" : ""), fmtNum(v));
          b.type = "button";
          b.disabled = (save.c || 0) < v;
          b.onclick = () => {
            clickSfx();
            coinAmt = v;
            input.value = String(v);
            syncCoinUI();
          };
          preButtons.push({ b, v });
          presets.append(b);
        }
        body.append(presets);

        const row = el("div", "rg-row");
        input.type = "number";
        input.min = "1";
        input.max = String(Math.max(1, Math.min(save.c || 0, MAX_COIN_SEND)));
        input.step = "1";
        input.value = String(coinAmt);
        input.oninput = () => {
          coinAmt = input.value === "" ? 0 : Math.floor(Number(input.value));
          syncCoinUI();
        };
        row.append(input, after);
        body.append(row);
        after.textContent = tr("after", { n: fmtNum(Math.max(0, (save.c || 0) - (Number(coinAmt) || 0))) });
      } else {
        if (!baits.length) {
          body.append(el("div", "rg-empty", tr("noBait")));
        } else {
          const blist = el("div", "rg-baits");
          for (const b of baits) {
            const owned = save.baits[b.id] || 0;
            const row = el("button", "rg-bait" + (b.id === baitId ? " on" : ""));
            row.type = "button";
            const info = el("div", "rg-bt");
            info.append(el("b", null, pickName(b.n)), el("small", null, pickName(b.d)));
            row.append(el("span", "rg-bi", b.icon), info, el("span", "rg-bc num", `×${fmtNum(owned)}`));
            row.onclick = () => {
              clickSfx();
              baitId = b.id;
              baitQty = Math.min(Math.max(1, baitQty), owned, MAX_BAIT_SEND);
              render();
            };
            blist.append(row);
          }
          body.append(blist);

          const owned = save.baits[baitId] || 1;
          baitQty = Math.min(Math.max(1, baitQty), owned, MAX_BAIT_SEND);
          body.append(el("p", "rg-label", tr("qty")));
          const qrow = el("div", "rg-qty");
          const qInput = el("input");
          const qBtns = [];
          const syncQ = () => {
            qBtns.forEach(({ b, v }) => b.classList.toggle("on", baitQty === v));
            updateSendState();
          };
          for (const v of QTY_PRESETS) {
            const b = el("button", "rg-pre num" + (baitQty === v ? " on" : ""), `×${v}`);
            b.type = "button";
            b.disabled = owned < v;
            b.onclick = () => {
              clickSfx();
              baitQty = v;
              qInput.value = String(v);
              syncQ();
            };
            qBtns.push({ b, v });
            qrow.append(b);
          }
          qInput.type = "number";
          qInput.min = "1";
          qInput.max = String(Math.min(owned, MAX_BAIT_SEND));
          qInput.step = "1";
          qInput.value = String(baitQty);
          qInput.style.width = "84px";
          qInput.style.height = "32px";
          qInput.style.borderRadius = "10px";
          qInput.style.border = "1px solid rgba(255,255,255,.22)";
          qInput.style.background = "#0b1030";
          qInput.style.color = "var(--white)";
          qInput.style.font = "inherit";
          qInput.style.fontWeight = "800";
          qInput.style.padding = "0 8px";
          qInput.oninput = () => {
            baitQty = qInput.value === "" ? 0 : Math.floor(Number(qInput.value));
            syncQ();
          };
          qrow.append(qInput);
          body.append(qrow);
        }
      }

      // Optional message
      const msgIn = el("input", "rg-msg");
      msgIn.type = "text";
      msgIn.maxLength = MAX_MSG_LEN;
      msgIn.placeholder = tr("msgPlaceholder");
      msgIn.value = note;
      msgIn.oninput = () => {
        note = msgIn.value;
      };
      msgIn.onkeydown = (e) => {
        if (e.key === "Enter" && sendBtn && !sendBtn.disabled) {
          e.preventDefault();
          doSend();
        }
      };
      body.append(msgIn);

      // Footer
      const foot = el("div", "rg-foot");
      sendBtn = el("button", "rg-send");
      sendBtn.type = "button";
      sendBtn.onclick = doSend;
      updateSendState();
      foot.append(sendBtn);

      if (save.rgOut.length) {
        foot.append(el("div", "rg-pending", tr("pending", { n: save.rgOut.length })));
      }
      foot.append(el("div", "rg-note", tr("note")));

      panel.replaceChildren(head, body, foot);
    }

    function open(preselectId) {
      if (!modal || isMini()) return;
      if (closeOthers) closeOthers();
      if (preselectId && preselectId !== ss.me.id) {
        targetId = preselectId;
      }
      if (!isOpen) {
        isOpen = true;
        modal.hidden = false;
      }
      render();
    }

    function close() {
      if (!modal || !isOpen) return;
      isOpen = false;
      modal.hidden = true;
    }

    function toggle() {
      clickSfx();
      if (isOpen) close();
      else open();
    }

    if (btn) btn.addEventListener("click", toggle);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
      });
    }

    syncBtn();
    ensureStore();

    return {
      open,
      close,
      toggle,
      lang() {
        syncBtn();
        if (isOpen) render();
      },
      onMessage,
      onParticipants() {
        flushOutbox(true);
        if (isOpen) render();
      },
      tick() {
        flushOutbox(false);
      },
      tipTag() {
        return tr("tipTag");
      },
      get isOpen() {
        return isOpen;
      },
    };
  }

  root.PFRoomGift = { create };
})(typeof window !== "undefined" ? window : globalThis);
