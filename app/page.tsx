"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";

type TableItem = {
  id: string;
  type: "rect" | "round";
  label: string;
  x: number;
  y: number;
  rotation: 0 | 90;
  w?: number;
  h?: number;
  diameter?: number;
  seats: number;
};

const ROOM_W = 61;
const ROOM_H = 56;
const PX_PER_FT = 12;
const GRID = 1;
const STORAGE_KEY = "event-layout-planner-v1";

function snap(value: number) {
  return Math.round(value / GRID) * GRID;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function rectFootprint(table: TableItem) {
  const w = table.w ?? 6;
  const h = table.h ?? 3;
  return table.rotation === 90 ? { w: h, h: w } : { w, h };
}

function tableFootprint(table: TableItem) {
  if (table.type === "round") {
    const d = table.diameter ?? 5;
    return { w: d, h: d };
  }
  return rectFootprint(table);
}

function createRect(idNum: number, x: number, y: number): TableItem {
  return {
    id: `rect-${idNum}`,
    type: "rect",
    label: `Rect ${idNum}`,
    x,
    y,
    rotation: 0,
    w: 6,
    h: 3,
    seats: 6,
  };
}

function createRound(idNum: number, x: number, y: number): TableItem {
  return {
    id: `round-${idNum}`,
    type: "round",
    label: `Round ${idNum}`,
    x,
    y,
    rotation: 0,
    diameter: 5,
    seats: 8,
  };
}

function generateInitialTables() {
  const items: TableItem[] = [];
  let rectNum = 1;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      items.push(createRect(rectNum, 2 + c * 8, 2 + r * 5));
      rectNum += 1;
    }
  }
  items.push(createRound(1, 24, 2));
  items.push(createRound(2, 31, 2));
  items.push(createRound(3, 38, 2));
  items.push(createRound(4, 45, 2));
  return items;
}

function encodeLayout(tables: TableItem[]) {
  if (typeof window === "undefined") return "";
  return window.btoa(encodeURIComponent(JSON.stringify(tables)));
}

function decodeLayout(value: string): TableItem[] | null {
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

export default function Page() {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [arrayRows, setArrayRows] = useState(4);
  const [arrayCols, setArrayCols] = useState(2);
  const [gapX, setGapX] = useState(2);
  const [gapY, setGapY] = useState(2);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const layoutParam = params.get("layout");
    if (layoutParam) {
      const decoded = decodeLayout(layoutParam);
      if (decoded) {
        setTables(decoded);
        return;
      }
    }
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setTables(parsed);
          return;
        }
      } catch {}
    }
    setTables(generateInitialTables());
  }, []);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tables));
  }, [tables, mounted]);

  const selected = useMemo(
    () => tables.find((t) => t.id === selectedId) ?? null,
    [tables, selectedId]
  );

  const nextRect = useMemo(() => {
    const nums = tables
      .filter((t) => t.type === "rect")
      .map((t) => Number(t.id.split("-")[1]) || 0);
    return (nums.length ? Math.max(...nums) : 0) + 1;
  }, [tables]);

  const nextRound = useMemo(() => {
    const nums = tables
      .filter((t) => t.type === "round")
      .map((t) => Number(t.id.split("-")[1]) || 0);
    return (nums.length ? Math.max(...nums) : 0) + 1;
  }, [tables]);

  const totals = useMemo(() => {
    const rectCount = tables.filter((t) => t.type === "rect").length;
    const roundCount = tables.filter((t) => t.type === "round").length;
    const seats = tables.reduce((sum, t) => sum + t.seats, 0);
    return { rectCount, roundCount, seats };
  }, [tables]);

  function updateSelected(patch: Partial<TableItem>) {
    if (!selectedId) return;
    setTables((prev) => prev.map((t) => (t.id === selectedId ? { ...t, ...patch } : t)));
  }

  function addRect() {
    if (totals.rectCount >= 20) return;
    const item = createRect(nextRect, 2, 2);
    setTables((prev) => [...prev, item]);
    setSelectedId(item.id);
  }

  function addRound() {
    if (totals.roundCount >= 8) return;
    const item = createRound(nextRound, 2, 2);
    setTables((prev) => [...prev, item]);
    setSelectedId(item.id);
  }

  function duplicateSelected() {
    if (!selected) return;
    if (selected.type === "rect" && totals.rectCount >= 20) return;
    if (selected.type === "round" && totals.roundCount >= 8) return;
    const newId = selected.type === "rect" ? `rect-${nextRect}` : `round-${nextRound}`;
    const copy: TableItem = {
      ...selected,
      id: newId,
      label: selected.type === "rect" ? `Rect ${nextRect}` : `Round ${nextRound}`,
      x: clamp(snap(selected.x + 2), 0, ROOM_W - tableFootprint(selected).w),
      y: clamp(snap(selected.y + 2), 0, ROOM_H - tableFootprint(selected).h),
    };
    setTables((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  }

  function deleteSelected() {
    if (!selectedId) return;
    setTables((prev) => prev.filter((t) => t.id !== selectedId));
    setSelectedId(null);
  }

  function clearLayout() {
    setTables([]);
    setSelectedId(null);
  }

  function resetDefaultLayout() {
    setTables(generateInitialTables());
    setSelectedId(null);
  }

  function rotateSelected() {
    if (!selected || selected.type !== "rect") return;
    const rotated = selected.rotation === 90 ? 0 : 90;
    const test = { ...selected, rotation: rotated as 0 | 90 };
    const fp = tableFootprint(test);
    updateSelected({
      rotation: rotated as 0 | 90,
      x: clamp(selected.x, 0, ROOM_W - fp.w),
      y: clamp(selected.y, 0, ROOM_H - fp.h),
    });
  }

  function createRectArray() {
    const items: TableItem[] = [];
    let rectNum = nextRect;
    for (let r = 0; r < arrayRows; r++) {
      for (let c = 0; c < arrayCols; c++) {
        if (totals.rectCount + items.length >= 20) break;
        items.push(createRect(rectNum, 2 + c * (6 + gapX), 2 + r * (3 + gapY)));
        rectNum += 1;
      }
    }
    setTables((prev) => [...prev, ...items]);
  }

  function onPointerDown(id: string) {
    setSelectedId(id);
    setDraggingId(id);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingId) return;
    const board = e.currentTarget.getBoundingClientRect();
    const item = tables.find((t) => t.id === draggingId);
    if (!item) return;
    const fp = tableFootprint(item);
    const x = snap((e.clientX - board.left) / PX_PER_FT - fp.w / 2);
    const y = snap((e.clientY - board.top) / PX_PER_FT - fp.h / 2);
    const boundedX = clamp(x, 0, ROOM_W - fp.w);
    const boundedY = clamp(y, 0, ROOM_H - fp.h);
    setTables((prev) => prev.map((t) => (t.id === draggingId ? { ...t, x: boundedX, y: boundedY } : t)));
  }

  function onPointerUp() {
    setDraggingId(null);
  }

  async function copyShareLink() {
    const encoded = encodeLayout(tables);
    const url = `${window.location.origin}${window.location.pathname}?layout=${encoded}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.history.replaceState({}, "", `?layout=${encoded}`);
    setTimeout(() => setCopied(false), 1800);
  }

  function exportLayout() {
    downloadFile("event-layout.json", JSON.stringify(tables, null, 2));
  }

  function importLayoutFromFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setTables(parsed);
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
      <div style={{ maxWidth: 1450, margin: "0 auto", display: "grid", gridTemplateColumns: "360px 1fr", gap: 16 }}>
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={panelStyle}>
            <h1 style={h1Style}>Event Layout Planner</h1>
            <div style={badgeWrapStyle}>
              <span style={badgeStyle}>Room: {ROOM_W}' × {ROOM_H}'</span>
              <span style={badgeStyle}>Rect: {totals.rectCount} / 20</span>
              <span style={badgeStyle}>Round: {totals.roundCount} / 8</span>
              <span style={badgeStyle}>Seats: {totals.seats}</span>
            </div>
            <p style={mutedStyle}>Drag tables to build a layout. Users can copy a share link or export a file and send it back to you.</p>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Save and Share</h2>
            <div style={buttonGridStyle}>
              <button style={primaryButtonStyle} onClick={copyShareLink}>Copy Share Link</button>
              <button style={secondaryButtonStyle} onClick={exportLayout}>Export JSON</button>
              <button style={secondaryButtonStyle} onClick={() => fileInputRef.current?.click()}>Import JSON</button>
              <button style={secondaryButtonStyle} onClick={() => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tables))}>Save in Browser</button>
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
            <h2 style={h2Style}>Add Tables</h2>
            <div style={buttonGridStyle}>
              <button style={primaryButtonStyle} onClick={addRect} disabled={totals.rectCount >= 20}>Add Rectangular</button>
              <button style={primaryButtonStyle} onClick={addRound} disabled={totals.roundCount >= 8}>Add Round</button>
              <button style={secondaryButtonStyle} onClick={clearLayout}>Clear Layout</button>
              <button style={secondaryButtonStyle} onClick={resetDefaultLayout}>Reset Defaults</button>
            </div>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Array Builder</h2>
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
                <input style={inputStyle} type="number" min={0} value={gapX} onChange={(e) => setGapX(Math.max(0, Number(e.target.value) || 0))} />
              </label>
              <label style={labelStyle}>
                Vertical gap (ft)
                <input style={inputStyle} type="number" min={0} value={gapY} onChange={(e) => setGapY(Math.max(0, Number(e.target.value) || 0))} />
              </label>
            </div>
            <button style={{ ...primaryButtonStyle, width: "100%", marginTop: 12 }} onClick={createRectArray}>Create {arrayRows} × {arrayCols} Rect Array</button>
          </div>

          <div style={panelStyle}>
            <h2 style={h2Style}>Selected Object</h2>
            {!selected ? (
              <p style={mutedStyle}>Select a table to edit it.</p>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{selected.label}</div>
                    <div style={smallMutedStyle}>{selected.type === "rect" ? "Rectangular table" : "Round table"}</div>
                  </div>
                  <span style={badgeStyle}>{selected.seats} seats</span>
                </div>

                <div style={fieldGridStyle}>
                  <label style={labelStyle}>
                    X Position
                    <input
                      style={inputStyle}
                      type="number"
                      value={selected.x}
                      onChange={(e) => {
                        const fp = tableFootprint(selected);
                        updateSelected({ x: clamp(snap(Number(e.target.value) || 0), 0, ROOM_W - fp.w) });
                      }}
                    />
                  </label>
                  <label style={labelStyle}>
                    Y Position
                    <input
                      style={inputStyle}
                      type="number"
                      value={selected.y}
                      onChange={(e) => {
                        const fp = tableFootprint(selected);
                        updateSelected({ y: clamp(snap(Number(e.target.value) || 0), 0, ROOM_H - fp.h) });
                      }}
                    />
                  </label>

                  {selected.type === "rect" ? (
                    <>
                      <label style={labelStyle}>
                        Length (ft)
                        <input style={inputStyle} type="number" min={1} value={selected.w ?? 6} onChange={(e) => updateSelected({ w: Math.max(1, Number(e.target.value) || 1) })} />
                      </label>
                      <label style={labelStyle}>
                        Width (ft)
                        <input style={inputStyle} type="number" min={1} value={selected.h ?? 3} onChange={(e) => updateSelected({ h: Math.max(1, Number(e.target.value) || 1) })} />
                      </label>
                    </>
                  ) : (
                    <label style={labelStyle}>
                      Diameter (ft)
                      <input style={inputStyle} type="number" min={1} value={selected.diameter ?? 5} onChange={(e) => updateSelected({ diameter: Math.max(1, Number(e.target.value) || 1) })} />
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
            style={{ overflow: "auto", height: "82vh", border: "1px solid #cbd5e1", borderRadius: 16, background: "white" }}
          >
            <div
              style={{
                position: "relative",
                width: ROOM_W * PX_PER_FT,
                height: ROOM_H * PX_PER_FT,
                backgroundImage: "linear-gradient(to right, rgba(148,163,184,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.25) 1px, transparent 1px)",
                backgroundSize: `${PX_PER_FT}px ${PX_PER_FT}px`,
              }}
            >
              <div style={{ position: "absolute", top: 8, left: 8, padding: "6px 10px", background: "rgba(15,23,42,.85)", color: "white", borderRadius: 8, fontSize: 12 }}>
                Room footprint: {ROOM_W}' × {ROOM_H}'
              </div>

              {tables.map((table) => {
                const fp = tableFootprint(table);
                const isSelected = selectedId === table.id;
                const baseStyle: React.CSSProperties = {
                  position: "absolute",
                  left: table.x * PX_PER_FT,
                  top: table.y * PX_PER_FT,
                  width: fp.w * PX_PER_FT,
                  height: fp.h * PX_PER_FT,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "grab",
                  userSelect: "none",
                  border: isSelected ? "3px solid #2563eb" : table.type === "rect" ? "2px solid #b45309" : "2px solid #047857",
                  background: isSelected ? "#dbeafe" : table.type === "rect" ? "#fef3c7" : "#d1fae5",
                  boxShadow: "0 2px 8px rgba(0,0,0,.08)",
                };

                return (
                  <button
                    key={table.id}
                    onPointerDown={() => onPointerDown(table.id)}
                    style={{
                      ...baseStyle,
                      borderRadius: table.type === "round" ? "999px" : 14,
                    }}
                    title={`${table.label} - ${table.seats} seats`}
                  >
                    {table.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 12, color: "#475569", fontSize: 14 }}>
            <div>Rect default: 6' × 3'</div>
            <div>Round default: 5' diameter</div>
            <div>Grid snap: 1 ft</div>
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
