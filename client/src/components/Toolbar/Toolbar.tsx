import React, { useState, useCallback, type CSSProperties } from 'react';
import { useCanvasStore } from '../../store/useCanvasStore';
import type { Tool } from '../../types/shapes';

/* ────────────────────── Icon Components ────────────────────── */

interface IconProps {
  active?: boolean;
  size?: number;
}

const iconColor = (active: boolean): string =>
  active ? '#e2e8f0' : '#94a3b8';

const SelectIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M5 3L12 20L14.5 12.5L21 10L5 3Z"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinejoin="round"
      fill={active ? 'rgba(226,232,240,0.12)' : 'none'}
    />
  </svg>
);

const PencilIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M16.5 3.5L20.5 7.5L7 21H3V17L16.5 3.5Z"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <path
      d="M14 6L18 10"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const RectIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="2.5"
      stroke={iconColor(active)}
      strokeWidth="1.8"
    />
  </svg>
);

const CircleIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke={iconColor(active)}
      strokeWidth="1.8"
    />
  </svg>
);

const ArrowIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M5 19L19 5"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M19 5L12 5M19 5L19 12"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const TextIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M6 5H18"
      stroke={iconColor(active)}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M12 5V20"
      stroke={iconColor(active)}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M9 20H15"
      stroke={iconColor(active)}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const EraserIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M19 11L14 16M14 16L9 21H3V15L13 5L19 11Z"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <path
      d="M21 21H9"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const TrashIcon: React.FC<IconProps> = ({ active = false, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M4 7H20"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M10 3H14"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M6 7L7 20H17L18 7"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M10 11V16M14 11V16"
      stroke={iconColor(active)}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

/* ────────────────────── Tooltip Wrapper ────────────────────── */

interface TooltipButtonProps {
  id: string;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const TooltipButton: React.FC<TooltipButtonProps> = ({
  id,
  label,
  shortcut,
  active = false,
  disabled = false,
  onClick,
  children,
}) => {
  const [hovered, setHovered] = useState(false);

  const buttonStyle: CSSProperties = {
    position: 'relative',
    width: 40,
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.35 : 1,
    transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
    background: active
      ? 'linear-gradient(135deg, rgba(99,102,241,0.3), rgba(168,85,247,0.3))'
      : hovered && !disabled
        ? 'rgba(255,255,255,0.08)'
        : 'transparent',
    boxShadow: active
      ? '0 0 16px rgba(139,92,246,0.35), inset 0 0 0 1px rgba(139,92,246,0.25)'
      : 'none',
    transform: hovered && !disabled && !active ? 'scale(1.05)' : 'scale(1)',
  };

  const tooltipStyle: CSSProperties = {
    position: 'absolute',
    left: 52,
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'rgba(15, 15, 30, 0.95)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 8,
    padding: '6px 12px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    opacity: hovered ? 1 : 0,
    transition: 'opacity 150ms ease, transform 150ms ease',
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
  };

  const labelStyle: CSSProperties = {
    fontSize: 12,
    fontWeight: 500,
    color: '#e2e8f0',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    letterSpacing: 0.2,
  };

  const shortcutBadgeStyle: CSSProperties = {
    fontSize: 10,
    fontWeight: 600,
    color: '#94a3b8',
    background: 'rgba(255,255,255,0.06)',
    borderRadius: 4,
    padding: '2px 6px',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    letterSpacing: 0.5,
  };

  return (
    <button
      id={id}
      type="button"
      style={buttonStyle}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`${label}${shortcut ? ` (${shortcut})` : ''}`}
      disabled={disabled}
    >
      {children}
      <div style={tooltipStyle}>
        <span style={labelStyle}>{label}</span>
        {shortcut && <span style={shortcutBadgeStyle}>{shortcut}</span>}
      </div>
    </button>
  );
};

/* ────────────────────── Tool Definitions ────────────────────── */

interface ToolDef {
  id: string;
  tool: Tool;
  label: string;
  shortcut: string;
  icon: React.FC<IconProps>;
}

const tools: ToolDef[] = [
  { id: 'tool-select', tool: 'select', label: 'Select', shortcut: 'V', icon: SelectIcon },
  { id: 'tool-eraser', tool: 'eraser', label: 'Eraser', shortcut: 'E', icon: EraserIcon },
  { id: 'tool-pencil', tool: 'pencil', label: 'Pencil', shortcut: 'P', icon: PencilIcon },
  { id: 'tool-rect', tool: 'rect', label: 'Rectangle', shortcut: 'R', icon: RectIcon },
  { id: 'tool-circle', tool: 'circle', label: 'Circle', shortcut: 'C', icon: CircleIcon },
  { id: 'tool-arrow', tool: 'arrow', label: 'Arrow', shortcut: 'A', icon: ArrowIcon },
  { id: 'tool-text', tool: 'text', label: 'Text', shortcut: 'T', icon: TextIcon },
];

/* ────────────────────── Palette & Stroke Presets ────────────────────── */

const COLOR_PALETTE = [
  '#e2e8f0',
  '#f472b6',
  '#a78bfa',
  '#60a5fa',
  '#34d399',
  '#fbbf24',
  '#fb923c',
  '#f87171',
] as const;

interface StrokePreset {
  width: number;
  label: string;
  dotSize: number;
}

const STROKE_PRESETS: StrokePreset[] = [
  { width: 1, label: 'Thin', dotSize: 6 },
  { width: 3, label: 'Medium', dotSize: 10 },
  { width: 5, label: 'Thick', dotSize: 14 },
];

/* ────────────────────── Toolbar Component ────────────────────── */

export const Toolbar: React.FC = () => {
  const tool = useCanvasStore((s) => s.tool);
  const strokeColor = useCanvasStore((s) => s.strokeColor);
  const strokeWidth = useCanvasStore((s) => s.strokeWidth);
  const selectedShapeId = useCanvasStore((s) => s.selectedShapeId);
  const stageConfig = useCanvasStore((s) => s.stageConfig);

  const setTool = useCanvasStore((s) => s.setTool);
  const setStrokeColor = useCanvasStore((s) => s.setStrokeColor);
  const setStrokeWidth = useCanvasStore((s) => s.setStrokeWidth);
  const deleteShape = useCanvasStore((s) => s.deleteShape);

  const handleDelete = useCallback(() => {
    if (selectedShapeId) {
      deleteShape(selectedShapeId);
    }
  }, [selectedShapeId, deleteShape]);

  const zoomPercent = Math.round(stageConfig.scale * 100);

  /* ── Styles ── */

  const sidebarStyle: CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: 64,
    height: '100vh',
    background: 'rgba(15, 15, 25, 0.85)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    borderRight: '1px solid rgba(255,255,255,0.08)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 16,
    zIndex: 100,
    boxShadow: '4px 0 30px rgba(0,0,0,0.3), 1px 0 0 rgba(139,92,246,0.06)',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    userSelect: 'none',
  };

  const sectionStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    width: '100%',
    padding: '0 12px',
  };

  const dividerStyle: CSSProperties = {
    width: 28,
    height: 1,
    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
    margin: '8px 0',
    borderRadius: 1,
  };

  const sectionLabelStyle: CSSProperties = {
    fontSize: 9,
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: 1.2,
    color: 'rgba(148,163,184,0.5)',
    marginBottom: 4,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  };

  const colorGridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 8,
    padding: '0 4px',
  };

  const strokePresetsStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '4px 0',
  };

  const spacerStyle: CSSProperties = {
    flex: 1,
  };

  const zoomBadgeStyle: CSSProperties = {
    fontSize: 10,
    fontWeight: 600,
    color: '#64748b',
    background: 'rgba(255,255,255,0.04)',
    borderRadius: 6,
    padding: '4px 8px',
    letterSpacing: 0.5,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    textAlign: 'center',
    minWidth: 40,
  };

  return (
    <aside style={sidebarStyle} aria-label="Drawing toolbar">
      {/* ─── Drawing Tools ─── */}
      <div style={sectionStyle}>
        {tools.map((t) => {
          const isActive = tool === t.tool;
          const IconComponent = t.icon;
          return (
            <TooltipButton
              key={t.id}
              id={t.id}
              label={t.label}
              shortcut={t.shortcut}
              active={isActive}
              onClick={() => setTool(t.tool)}
            >
              <IconComponent active={isActive} />
            </TooltipButton>
          );
        })}
      </div>

      {/* ─── Divider ─── */}
      <div style={dividerStyle} />

      {/* ─── Color Palette ─── */}
      <div style={{ ...sectionStyle, gap: 6 }}>
        <span style={sectionLabelStyle}>Color</span>
        <div style={colorGridStyle}>
          {COLOR_PALETTE.map((color) => {
            const isActive = strokeColor === color;
            return (
              <ColorSwatch
                key={color}
                color={color}
                active={isActive}
                onClick={() => setStrokeColor(color)}
              />
            );
          })}
        </div>
      </div>

      {/* ─── Divider ─── */}
      <div style={dividerStyle} />

      {/* ─── Stroke Width ─── */}
      <div style={{ ...sectionStyle, gap: 6 }}>
        <span style={sectionLabelStyle}>Stroke</span>
        <div style={strokePresetsStyle}>
          {STROKE_PRESETS.map((preset) => {
            const isActive = strokeWidth === preset.width;
            return (
              <StrokeDot
                key={preset.width}
                preset={preset}
                active={isActive}
                color={strokeColor}
                onClick={() => setStrokeWidth(preset.width)}
              />
            );
          })}
        </div>
      </div>

      {/* ─── Spacer ─── */}
      <div style={spacerStyle} />

      {/* ─── Actions ─── */}
      <div style={{ ...sectionStyle, gap: 6 }}>
        <TooltipButton
          id="tool-delete"
          label="Delete"
          active={false}
          disabled={!selectedShapeId}
          onClick={handleDelete}
        >
          <TrashIcon active={!!selectedShapeId} />
        </TooltipButton>

        {/* ─── Zoom ─── */}
        <div style={zoomBadgeStyle} title={`Zoom: ${zoomPercent}%`}>
          {zoomPercent}%
        </div>
      </div>
    </aside>
  );
};

/* ────────────────────── Color Swatch Sub-Component ────────────────────── */

interface ColorSwatchProps {
  color: string;
  active: boolean;
  onClick: () => void;
}

const ColorSwatch: React.FC<ColorSwatchProps> = ({ color, active, onClick }) => {
  const [hovered, setHovered] = useState(false);

  const swatchStyle: CSSProperties = {
    width: 16,
    height: 16,
    borderRadius: '50%',
    background: color,
    border: 'none',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
    outline: active
      ? `1.5px solid ${color}`
      : hovered
        ? '1.5px solid rgba(255,255,255,0.2)'
        : '1.5px solid transparent',
    outlineOffset: 1.5,
    transform: hovered ? 'scale(1.15)' : 'scale(1)',
    boxShadow: active
      ? `0 0 8px ${color}44`
      : 'none',
    padding: 0,
  };

  return (
    <button
      type="button"
      style={swatchStyle}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`Color ${color}`}
      title={color}
    />
  );
};

/* ────────────────────── Stroke Dot Sub-Component ────────────────────── */

interface StrokeDotProps {
  preset: StrokePreset;
  active: boolean;
  color: string;
  onClick: () => void;
}

const StrokeDot: React.FC<StrokeDotProps> = ({ preset, active, color, onClick }) => {
  const [hovered, setHovered] = useState(false);

  const outerStyle: CSSProperties = {
    width: 28,
    height: 28,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    border: 'none',
    background: active
      ? 'rgba(255,255,255,0.08)'
      : hovered
        ? 'rgba(255,255,255,0.04)'
        : 'transparent',
    transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
    padding: 0,
    outline: active ? `1.5px solid rgba(139,92,246,0.4)` : '1.5px solid transparent',
    transform: hovered ? 'scale(1.1)' : 'scale(1)',
  };

  const dotStyle: CSSProperties = {
    width: preset.dotSize,
    height: preset.dotSize,
    borderRadius: '50%',
    background: active ? color : '#64748b',
    transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: active ? `0 0 6px ${color}44` : 'none',
  };

  return (
    <button
      type="button"
      style={outerStyle}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`${preset.label} stroke (${preset.width}px)`}
      title={`${preset.label} (${preset.width}px)`}
    >
      <div style={dotStyle} />
    </button>
  );
};

export default Toolbar;
