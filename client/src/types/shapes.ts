/** Shape types matching the CollabWhiteBoard root data contract */

export type ShapeType = 'rect' | 'circle' | 'pencil' | 'arrow' | 'text';

export type Tool = 'select' | 'eraser' | ShapeType;

export interface Shape {
  id: string;           // crypto.randomUUID()
  type: ShapeType;
  x: number;
  y: number;
  attrs: Record<string, any>; // color, strokeWidth, width, height, points, radius, text, fontSize, etc.
  createdBy: string;    // user_id
}

export interface StageConfig {
  x: number;
  y: number;
  scale: number;
}
