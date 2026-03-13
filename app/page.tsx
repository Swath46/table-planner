"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type ItemCategory =
  | "standardRect"
  | "standardRound"
  | "registration"
  | "food"
  | "drink"
  | "misc"
  | "stage";

type LayoutItem = {
  id: string;
  type: "rect" | "round";
  category: ItemCategory;
  label: string;
  x: number;
  y: number;
  rotation: 0 | 90;
  w?: number;
  h?: number;
  diameter?: number;
  seats: number;
};

type Pillar = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

const ROOM_W = 61.33; // 61'4"
const ROOM_H = 76;
const PX_PER_FT = 12;
const GRID = 0.25;
const STORAGE_KEY = "event-layout-planner-v4";

const MAX_COUNTS = {
  standardRect: 20,
  standardRound: 8,
  registration: 1,
  food: 3,
  drink: 2,
  misc: 3,
  stage: 1,
} as const;

// 3' x 3' pillars forming the large square around the open pavilion area.
const PILLARS: Pillar[] = [
  // top row
  { id: "P1", x: 2.5, y: 2, w: 3, h: 3 },
  { id: "P2", x: 21, y: 2, w: 3, h: 3 },
  { id: "P3", x: 39, y: 2, w: 3, h: 3 },
  { id: "P4", x: 55.5, y: 2, w: 3, h: 3 },

  // right side
  { id: "P5", x: 55.5, y: 24.5, w: 3, h: 3 },
  { id: "P6", x: 55.5, y: 47, w: 3, h: 3 },
  { id: "P7", x: 55.5, y: 71, w: 3, h: 3 },

  // bottom row
  { id: "P8", x: 39, y: 71, w: 3, h: 3 },
  { id: "P9", x: 21, y: 71, w: 3, h: 3 },
  { id: "P10", x: 2.5, y: 71, w: 3, h: 3 },

  // left side
  { id: "P11", x: 2.5, y: 47, w: 3, h: 3 },
  { id: "P12", x: 2.5, y: 24.5, w: 3, h: 3 },
];

function snap(value: number) {
  return Math.round(value / GRID) * GRID;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getCountForCategory(items: LayoutItem[], category: ItemCategory) {
  return items.filter((item) => item.category === category).length;
}

function nextNumberForCategory(items: LayoutItem[], category: ItemCategory) {
  const nums = items
    .filter((item) => item.category === category)
    .map((item) => {
      const parts = item.id.split("-");
      return Number(parts[parts.length - 1]) || 0;
    });
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

function getPreset(category: ItemCategory, num: number) {
  switch (category) {
    case "standardRect":
      return {
        idPrefix: "rect",
        label: `Rect ${num}`,
        type: "rect" as const,
        w: 6,
        h: 3,
        seats: 6,
      };
    case "standardRound":
      return {
        idPrefix: "round",
        label: `Round ${num}`,
        type: "round" as const,
        diameter: 5,
        seats: 8,
      };
    case "registration":
      return {
        idPrefix: "registration",
        label: `Registration ${num}`,
        type: "rect" as const,
        w: 6,
        h: 2,
        seats: 2,
      };
    case "food":
      return {
        idPrefix: "food",
        label: `Food ${num}`,
        type: "rect" as const,
        w: 6,
        h: 2,
        seats: 0,
      };
    case "drink":
      return {
        idPrefix: "drink",
        label: `Drink ${num}`,
        type: "rect" as const,
        w: 6,
        h: 2,
        seats: 0,
      };
    case "misc":
      return {
        idPrefix: "misc",
        label: `Misc ${num}`,
        type: "rect" as const,
        w: 6,
        h: 2,
        seats: 0,
      };
    case "stage":
      return {
        idPrefix: "stage",
        label: `Stage ${num}`,
        type: "rect" as const,
        w: 8,
        h: 12,
        seats: 0,
      };
    default:
      return {
        idPrefix: "rect",
        label: `Rect ${num}`,
        type: "rect" as const,
        w: 6,
        h: 3,
        seats: 6,
      };
  }
}

function createItem(category: ItemCategory, num: number, x: number, y: number): LayoutItem {
  const preset = getPreset(category, num);

  if (preset.type === "round") {
    return {
      id: `${preset.idPrefix}-${num}`,
      type: "round",
      category,
      label: preset.label,
      x,
      y,
      rotation: 0,
      diameter: preset.diameter,
      seats: preset.seats,
    };
  }

  return {
    id: `${preset.idPrefix}-${num}`,
    type: "rect",
    category,
    label: preset.label,
    x,
    y,
    rotation: 0,
    w: preset.w,
    h: preset.h,
    seats: preset.seats,
  };
}

function itemFootprint(item: LayoutItem) {
  if (item.type === "round") {
    const d = item.diameter ?? 5;
    return { w: d, h: d };
  }

  const w = item.w ?? 6;
  const h = item.h ?? 3;
  return item.rotation === 90 ? { w: h, h: w } : { w, h };
}

function encodeLayout(items: LayoutItem[]) {
  if (typeof window === "undefined") return "";
  return window.btoa(encodeURIComponent(JSON.stringify(items)));
}

function decodeLayout(value: string): LayoutItem[] | null {
  try {
    if (typeof window === "undefined") return null;
    const parsed = JSON.parse(decodeURIComponent(window.atob(value)));
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function downloadFile(filename: string, content: string, type = "application/json") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getItemColors(item: LayoutItem, selected: boolean) {
  if (selected) {
    return { border: "#2563eb", background: "#dbeafe", text: "#1e3a8a" };
  }

  switch (item.category) {
    case "standardRect":
      return { border: "#b45309", background: "#fef3c7", text: "#78350f" };
    case "standardRound":
      return { border: "#047857", background: "#d1fae5", text: "#065f46" };
    case "registration":
      return { border: "#7c3aed", background: "#ede9fe", text: "#5b21b6" };
    case "food":
      return { border: "#b91c1c", background: "#fee2e2", text: "#7f1d1d" };
    case "drink":
      return { border: "#0369a1", background: "#e0f2fe", text: "#0c4a6e" };
    case "misc":
      return { border: "#52525b", background: "#f4f4f5", text: "#27272a" };
    case "stage":
      return { border: "#111827", background: "#d1d5db", text: "#111827" };
    default:
      return { border: "#334155", background: "#e2e8f0", text: "#0f172a" };
  }
}

function categoryLabel(category: ItemCategory) {
  switch (category) {
    case "standardRect":
      return "Rectangular";
    case "standardRound":
      return "Round";
    case "registration":
      return "Registration";
    case "food":
      return "Food";
    case "drink":
      return "Drink";
    case "misc":
      return "Misc";
    case "stage":
      return "Stage";
    default:
      return category;
  }
}

function generateDefaultLayout() {
  const items: LayoutItem[] = [];

  let rectNum = 1;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      items.push(createItem("standardRect", rectNum, 6 + c * 10, 8 + r * 6));
      rectNum += 1;
    }
  }

  items.push(createItem("standardRound", 1, 28, 8));
  items.push(createItem("standardRound", 2, 35, 8));
  items.push(createItem("standardRound", 3, 42, 8));
  items.push(createItem("standardRound", 4, 49, 8));

  return items;
}

export default function Page() {
  const [items, setItems] = useState<LayoutItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [arrayRows, setArrayRows] = useState(4);
  const [arrayCols, setArrayCols] = useState(2);
  const [gapX, setGapX] = useState(2);
  const [gapY, setGapY] = useState(2);
  const [copied, setCopied] = useState(false);
  const [moveAllMode, setMoveAllMode] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragSnapshot, setDragSnapshot] = useState<LayoutItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const layoutParam = params.get("layout");

    if (layoutParam) {
      const decoded = decodeLayout(layoutParam);
      if (decoded) {
        setItems(decoded);
        return;
      }
    }

    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
          return;
        }
      } catch {
        // ignore parse failures and fall back to default layout
      }
    }

    setItems(generateDefaultLayout());
  }, []);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, mounted]);

  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? null, [items, selectedId]);

  const totals = useMemo(() => {
    const totalSeats = items.reduce((sum, item) => sum + item.seats, 0);
    return {
      standardRect: getCountForCategory(items, "standardRect"),
      standardRound: getCountForCategory(items, "standardRound"),
      registration: getCountForCategory(items, "registration"),
      food: getCountForCategory(items, "food"),
      drink: getCountForCategory(items, "drink"),
      misc: getCountForCategory(items, "misc"),
      stage: getCountForCategory(items, "stage"),
      totalSeats,
    };
  }, [items]);

  function updateSelected(patch: Partial<LayoutItem>) {
    if (!selectedId) return;
    setItems((prev) => prev.map((item) => (item.id === selectedId ? { ...item, ...patch } : item)));
  }

  function addCategory(category: ItemCategory) {
    if (getCountForCategory(items, category) >= MAX_COUNTS[category]) return;
    const num = nextNumberForCategory(items, category);
    const item = createItem(category, num, 6, 6);
    setItems((prev) => [...prev, item]);
    setSelectedId(item.id);
  }

  function duplicateSelected() {
    if (!selected) return;
    if (getCountForCategory(items, selected.category) >= MAX_COUNTS[selected.category]) return;

    const nextNum = nextNumberForCategory(items, selected.category);
    const preset = getPreset(selected.category, nextNum);
    const fp = itemFootprint(selected);

    const copy: LayoutItem = {
      ...selected,
      id: `${preset.idPrefix}-${nextNum}`,
      label: preset.label,
      x: clamp(snap(selected.x + 2), 0, ROOM_W - fp.w),
      y: clamp(snap(selected.y + 2), 0, ROOM_H - fp.h),
    };

    setItems((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!selectedId) return;
    setItems((prev) => prev.filter((item) => item.id !== selectedId));
    setSelectedId(null);
  }

  function clearLayout() {
    setItems([]);
    setSelectedId(null);
  }

  function resetDefaultLayout() {
    setItems(generateDefaultLayout());
    setSelectedId(null);
  }

  function rotateSelected() {
    if (!selected || selected.type !== "rect") return;
    const rotated = selected.rotation === 90 ? 0 : 90;
    const candidate = { ...selected, rotation: rotated as 0 | 90 };
    const fp = itemFootprint(candidate);

    updateSelected({
      rotation: rotated as 0 | 90,
      x: clamp(selected.x, 0, ROOM_W - fp.w),
      y: clamp(selected.y, 0, ROOM_H - fp.h),
    });
  }

  function createRectArray() {
    const nextItems: LayoutItem[] = [];
    let nextNum = nextNumberForCategory(items, "standardRect");
    const currentCount = getCountForCategory(items, "standardRect");

    for (let r = 0; r < arrayRows; r++) {
      for (let c = 0; c < arrayCols; c++) {
        if (currentCount + nextItems.length >= MAX_COUNTS.standardRect) break;
        nextItems.push(createItem("standardRect", nextNum, 6 + c * (6 + gapX), 8 + r * (3 + gapY)));
        nextNum += 1;
      }
    }

    setItems((prev) => [...prev, ...nextItems]);
  }

  function onPointerDown(id: string, e?: React.PointerEvent<HTMLButtonElement>) {
    setSelectedId(id);
    setDraggingId(id);

    if (moveAllMode && e) {
      const board = e.currentTarget.parentElement?.getBoundingClientRect();
      if (!board) return;
      setDragStart({ x: e.clientX - board.left, y: e.clientY - board.top });
      setDragSnapshot(items);
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingId) return;
    const board = e.currentTarget.getBoundingClientRect();

    if (moveAllMode && dragStart && dragSnapshot.length > 0) {
      const deltaX = snap((e.clientX - board.left - dragStart.x) / PX_PER_FT);
      const deltaY = snap((e.clientY - board.top - dragStart.y) / PX_PER_FT);

      const shifted = dragSnapshot.map((entry) => {
        const fp = itemFootprint(entry);
        return {
          ...entry,
          x: clamp(snap(entry.x + deltaX), 0, ROOM_W - fp.w),
          y: clamp(snap(entry.y + deltaY), 0, ROOM_H - fp.h),
        };
      });

      setItems(shifted);
      return;
    }

    const item = items.find((entry) => entry.id === draggingId);
    if (!item) return;

    const fp = itemFootprint(item);
    const x = snap((e.clientX - board.left) / PX_PER_FT - fp.w / 2);
    const y = snap((e.clientY - board.top) / PX_PER_FT - fp.h / 2);
    const boundedX = clamp(x, 0, ROOM_W - fp.w);
    const boundedY = clamp(y, 0, ROOM_H - fp.h);

    setItems((prev) => prev.map((entry) => (entry.id === draggingId ? { ...entry, x: boundedX, y: boundedY } : entry)));
  }

  function onPointerUp() {
    setDraggingId(null);
    setDragStart(null);
    setDragSnapshot([]);
  }

  async function copyShareLink() {
    const encoded = encodeLayout(items);
    const url = `${window.location.origin}${window.location.pathname}?layout=${encoded}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.history.replaceState({}, "", `?layout=${encoded}`);
    setTimeout(() => setCopied(false), 1800);
  }

  function exportLayout() {
    downloadFile("event-layout.json", JSON.stringify(items, null, 2));
  }

  function importLayoutFromFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setItems(parsed);
          setSelectedId(null);
        }
      } catch {
        alert("Could not import that file.");
      }
    };
    reader.readAsText(file);
  }

  if (!mounted) {
    return <div style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>Loading planner...</div>;
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f8fafc", padding: 16, fontFamily: "Arial, sans-serif", color: "#0f172a" }}>
      <div style={{ maxWidth: 1500, margin: "0 auto", display: "grid", gridTemplateColumns: "390px 1fr", gap: 16 }}>
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={panelStyle}>
            <h1 style={h1Style}>Event Layout Planner</h1>
            <div style={badgeWrapStyle}>
              <span style={badgeStyle}>Room: 61'4&quot; × 76'</span>
              <span style={badgeStyle}>Inside pillar span: 56' × 72'</span>
              <span style={badgeStyle}>Seats: {totals.totalSeats}</span>
              <span style={badgeStyle}>Pillars: {PILLARS.length}</span>
            </div>
            <p style={mutedStyle}>Pillars are fixed obstacles. Tables, specialty items, and the stage are draggable. Turn on Move All to shift the whole layout together.</p>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Save and Share</h2>
            <div style={buttonGridStyle}>
              <button style={primaryButtonStyle} onClick={copyShareLink}>Copy Share Link</button>
              <button style={secondaryButtonStyle} onClick={exportLayout}>Export JSON</button>
              <button style={secondaryButtonStyle} onClick={() => fileInputRef.current?.click()}>Import JSON</button>
              <button style={secondaryButtonStyle} onClick={() => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))}>Save in Browser</button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importLayoutFromFile(file);
              }}
            />
            <p style={smallMutedStyle}>{copied ? "Share link copied." : "Copy Share Link stores the current layout in the URL so users can text or email it."}</p>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Add Seating and Objects</h2>
            <div style={buttonGridStyle}>
              <button style={primaryButtonStyle} onClick={() => addCategory("standardRect")} disabled={totals.standardRect >= MAX_COUNTS.standardRect}>Add Rect</button>
              <button style={primaryButtonStyle} onClick={() => addCategory("standardRound")} disabled={totals.standardRound >= MAX_COUNTS.standardRound}>Add Round</button>
              <button style={secondaryButtonStyle} onClick={() => addCategory("registration")} disabled={totals.registration >= MAX_COUNTS.registration}>Add Registration</button>
              <button style={secondaryButtonStyle} onClick={() => addCategory("food")} disabled={totals.food >= MAX_COUNTS.food}>Add Food Table</button>
              <button style={secondaryButtonStyle} onClick={() => addCategory("drink")} disabled={totals.drink >= MAX_COUNTS.drink}>Add Drink Table</button>
              <button style={secondaryButtonStyle} onClick={() => addCategory("misc")} disabled={totals.misc >= MAX_COUNTS.misc}>Add Misc Table</button>
              <button style={secondaryButtonStyle} onClick={() => addCategory("stage")} disabled={totals.stage >= MAX_COUNTS.stage}>Add Stage</button>
              <button style={secondaryButtonStyle} onClick={clearLayout}>Clear Layout</button>
              <button
                style={moveAllMode ? primaryButtonStyle : secondaryButtonStyle}
                onClick={() => setMoveAllMode((prev) => !prev)}
              >
                {moveAllMode ? "Move All: ON" : "Move All: OFF"}
              </button>
              <button style={secondaryButtonStyle} onClick={resetDefaultLayout}>Reset Defaults</button>
            </div>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Available Counts</h2>
            <div style={infoGridStyle}>
              <div style={infoItemStyle}>Rectangular: {totals.standardRect} / {MAX_COUNTS.standardRect}</div>
              <div style={infoItemStyle}>Round: {totals.standardRound} / {MAX_COUNTS.standardRound}</div>
              <div style={infoItemStyle}>Registration: {totals.registration} / {MAX_COUNTS.registration}</div>
              <div style={infoItemStyle}>Food: {totals.food} / {MAX_COUNTS.food}</div>
              <div style={infoItemStyle}>Drink: {totals.drink} / {MAX_COUNTS.drink}</div>
              <div style={infoItemStyle}>Misc: {totals.misc} / {MAX_COUNTS.misc}</div>
              <div style={infoItemStyle}>Stage: {totals.stage} / {MAX_COUNTS.stage}</div>
            </div>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Rectangular Array Builder</h2>
            <div style={fieldGridStyle}>
              <label style={labelStyle}>
                Rows
                <input style={inputStyle} type="number" min={1} value={arrayRows} onChange={(e) => setArrayRows(Math.max(1, Number(e.target.value) || 1))} />
              </label>
              <label style={labelStyle}>
                Columns
                <input style={inputStyle} type="number" min={1} value={arrayCols} onChange={(e) => setArrayCols(Math.max(1, Number(e.target.value) || 1))} />
              </label>
              <label style={labelStyle}>
                Horizontal gap (ft)
                <input style={inputStyle} type="number" min={0} step={0.25} value={gapX} onChange={(e) => setGapX(Math.max(0, Number(e.target.value) || 0))} />
              </label>
              <label style={labelStyle}>
                Vertical gap (ft)
                <input style={inputStyle} type="number" min={0} step={0.25} value={gapY} onChange={(e) => setGapY(Math.max(0, Number(e.target.value) || 0))} />
              </label>
            </div>
            <button style={{ ...primaryButtonStyle, width: "100%", marginTop: 12 }} onClick={createRectArray}>Create {arrayRows} × {arrayCols} Rect Array</button>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Selected Object</h2>
            {!selected ? (
              <p style={mutedStyle}>Select a table, specialty object, or stage to edit it.</p>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{selected.label}</div>
                    <div style={smallMutedStyle}>{categoryLabel(selected.category)}</div>
                  </div>
                  <span style={badgeStyle}>{selected.seats} seats</span>
                </div>

                <div style={fieldGridStyle}>
                  <label style={labelStyle}>
                    X Position
                    <input
                      style={inputStyle}
                      type="number"
                      step={0.25}
                      value={selected.x}
                      onChange={(e) => {
                        const fp = itemFootprint(selected);
                        updateSelected({ x: clamp(snap(Number(e.target.value) || 0), 0, ROOM_W - fp.w) });
                      }}
                    />
                  </label>
                  <label style={labelStyle}>
                    Y Position
                    <input
                      style={inputStyle}
                      type="number"
                      step={0.25}
                      value={selected.y}
                      onChange={(e) => {
                        const fp = itemFootprint(selected);
                        updateSelected({ y: clamp(snap(Number(e.target.value) || 0), 0, ROOM_H - fp.h) });
                      }}
                    />
                  </label>

                  {selected.type === "rect" ? (
                    <>
                      <label style={labelStyle}>
                        Length (ft)
                        <input style={inputStyle} type="number" min={1} step={0.25} value={selected.w ?? 6} onChange={(e) => updateSelected({ w: Math.max(1, Number(e.target.value) || 1) })} />
                      </label>
                      <label style={labelStyle}>
                        Width (ft)
                        <input style={inputStyle} type="number" min={1} step={0.25} value={selected.h ?? 3} onChange={(e) => updateSelected({ h: Math.max(1, Number(e.target.value) || 1) })} />
                      </label>
                    </>
                  ) : (
                    <label style={labelStyle}>
                      Diameter (ft)
                      <input style={inputStyle} type="number" min={1} step={0.25} value={selected.diameter ?? 5} onChange={(e) => updateSelected({ diameter: Math.max(1, Number(e.target.value) || 1) })} />
                    </label>
                  )}

                  <label style={labelStyle}>
                    Seats
                    <input style={inputStyle} type="number" min={0} value={selected.seats} onChange={(e) => updateSelected({ seats: Math.max(0, Number(e.target.value) || 0) })} />
                  </label>
                </div>

                <div style={{ ...buttonGridStyle, marginTop: 12 }}>
                  {selected.type === "rect" ? <button style={secondaryButtonStyle} onClick={rotateSelected}>Rotate 90°</button> : <div />}
                  <button style={secondaryButtonStyle} onClick={duplicateSelected}>Duplicate</button>
                  <button style={dangerButtonStyle} onClick={deleteSelected}>Delete</button>
                </div>
              </>
            )}
          </div>
        </section>

        <section style={panelStyle}>
          <h2 style={h2Style}>Floor Layout</h2>
          <div
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            style={{ overflow: "auto", height: "84vh", border: "1px solid #cbd5e1", borderRadius: 16, background: "white" }}
          >
            <div
              style={{
                position: "relative",
                width: ROOM_W * PX_PER_FT,
                height: ROOM_H * PX_PER_FT,
                backgroundImage: "linear-gradient(to right, rgba(148,163,184,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.25) 1px, transparent 1px)",
                backgroundSize: `${GRID * PX_PER_FT}px ${GRID * PX_PER_FT}px`,
              }}
            >
              <div style={{ position: "absolute", top: 8, left: 8, padding: "6px 10px", background: "rgba(15,23,42,.85)", color: "white", borderRadius: 8, fontSize: 12, zIndex: 5 }}>
                Pavilion: 61'4" × 76'
              </div>

              {PILLARS.map((pillar) => (
                <div
                  key={pillar.id}
                  style={{
                    position: "absolute",
                    left: pillar.x * PX_PER_FT,
                    top: pillar.y * PX_PER_FT,
                    width: pillar.w * PX_PER_FT,
                    height: pillar.h * PX_PER_FT,
                    background: "#475569",
                    border: "2px solid #1e293b",
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "white",
                    fontSize: 10,
                    fontWeight: 700,
                    zIndex: 1,
                  }}
                  title={pillar.id}
                >
                  {pillar.id}
                </div>
              ))}

              {items.map((item) => {
                const fp = itemFootprint(item);
                const isSelected = selectedId === item.id;
                const colors = getItemColors(item, isSelected);

                const baseStyle: React.CSSProperties = {
                  position: "absolute",
                  left: item.x * PX_PER_FT,
                  top: item.y * PX_PER_FT,
                  width: fp.w * PX_PER_FT,
                  height: fp.h * PX_PER_FT,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "grab",
                  userSelect: "none",
                  border: `3px solid ${colors.border}`,
                  background: colors.background,
                  color: colors.text,
                  boxShadow: "0 2px 8px rgba(0,0,0,.08)",
                  zIndex: 2,
                  textAlign: "center",
                  padding: 4,
                };

                return (
                  <button
                    key={item.id}
                    onPointerDown={(e) => onPointerDown(item.id, e)}
                    style={{
                      ...baseStyle,
                      borderRadius: item.type === "round" ? "999px" : 14,
                    }}
                    title={`${item.label} - ${item.seats} seats`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 12, color: "#475569", fontSize: 14 }}>
            <div>Rect default: 6' × 3'</div>
            <div>Round default: 5' diameter</div>
            <div>Stage default: 8' × 12'</div>
            <div>Grid snap: 0.25 ft</div>
          </div>
        </section>
      </div>
    </main>
  );
}

const panelStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 18,
  padding: 16,
  boxShadow: "0 2px 10px rgba(15,23,42,.04)",
};

const h1Style: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 800,
  margin: 0,
  marginBottom: 12,
};

const h2Style: React.CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  margin: 0,
  marginBottom: 12,
};

const mutedStyle: React.CSSProperties = {
  color: "#475569",
  fontSize: 14,
  lineHeight: 1.5,
  margin: 0,
};

const smallMutedStyle: React.CSSProperties = {
  color: "#64748b",
  fontSize: 12,
  lineHeight: 1.5,
  margin: 0,
  marginTop: 10,
};

const badgeWrapStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  marginBottom: 12,
};

const badgeStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "6px 10px",
  borderRadius: 999,
  background: "#e2e8f0",
  fontSize: 12,
  fontWeight: 700,
};

const buttonGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 8,
};

const primaryButtonStyle: React.CSSProperties = {
  border: "none",
  background: "#0f172a",
  color: "white",
  padding: "10px 12px",
  borderRadius: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  background: "white",
  color: "#0f172a",
  padding: "10px 12px",
  borderRadius: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle: React.CSSProperties = {
  border: "none",
  background: "#b91c1c",
  color: "white",
  padding: "10px 12px",
  borderRadius: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const fieldGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 10,
};

const infoGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 8,
};

const infoItemStyle: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  padding: "10px 12px",
  fontSize: 13,
  color: "#334155",
  background: "#f8fafc",
};

const labelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  fontSize: 13,
  fontWeight: 700,
  color: "#334155",
};

const inputStyle: React.CSSProperties = {
  border: "1px solid #cbd5e1",
  borderRadius: 10,
  padding: "10px 12px",
  fontSize: 14,
};
