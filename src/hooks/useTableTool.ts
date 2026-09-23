import { useState, useCallback, RefObject, useRef } from 'react';
import { Stroke, TableStroke, ToolType } from '../types';
import { getTableLayout } from '../utils/geometry';

interface UseTableToolProps {
  strokesRef: RefObject<Stroke[]>;
  activeTool: ToolType;
  setActiveTool: (tool: ToolType) => void;
  activeColor: string;
  strokeSize: number;
  persistStrokes: () => void;
  redraw: () => void;
  pushUndo: (entry: any) => void;
}

export const useTableTool = ({
  strokesRef,
  activeTool,
  setActiveTool,
  activeColor,
  strokeSize,
  persistStrokes,
  redraw,
  pushUndo,
}: UseTableToolProps) => {
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null);
  const [tempText, setTempText] = useState<string>('');
  
  // Snapshots the table before active edits on a cell started, allowing perfect undo and cancel restorations
  const snapshotRef = useRef<TableStroke | null>(null);

  // Find table stroke by ID
  const findTable = useCallback((id: string): TableStroke | null => {
    const s = strokesRef.current?.find(st => st.id === id);
    if (s && s.type === 'table') {
      return s as TableStroke;
    }
    return null;
  }, [strokesRef]);

  // Handle live cell text changes and render instantly on the canvas
  const handleLiveTextChange = useCallback((val: string) => {
    setTempText(val);

    if (!editingTableId || !editingCell) return;
    const table = findTable(editingTableId);
    if (!table) return;

    if (!table.cells) {
      table.cells = Array(table.rows).fill(null).map(() => Array(table.cols).fill(''));
    }
    table.cells[editingCell.r][editingCell.c] = val;

    redraw();
  }, [editingTableId, editingCell, findTable, redraw]);

  // Commit current cell edit text
  const commitCellEdit = useCallback(() => {
    if (!editingTableId || !editingCell) return;
    const table = findTable(editingTableId);
    if (!table) return;

    // Remove the transient _editingCell property
    delete table._editingCell;

    const before = snapshotRef.current || JSON.parse(JSON.stringify(table));
    delete before._editingCell;

    const cellRow = editingCell.r;
    const cellCol = editingCell.c;
    const originalVal = (before.cells && before.cells[cellRow] && before.cells[cellRow][cellCol]) || '';

    if (originalVal !== tempText) {
      if (!table.cells) table.cells = Array(table.rows).fill(null).map(() => Array(table.cols).fill(''));
      table.cells[cellRow][cellCol] = tempText;

      const after = JSON.parse(JSON.stringify(table));
      delete after._editingCell;

      pushUndo({
        type: 'edit',
        before,
        after,
      });

      persistStrokes();
      redraw();
    }

    snapshotRef.current = null;
  }, [editingTableId, editingCell, tempText, findTable, pushUndo, persistStrokes, redraw]);

  // Cancel cell edit and restore pre-edit snapshot
  const cancelCellEdit = useCallback(() => {
    if (editingTableId && snapshotRef.current && strokesRef.current) {
      const idx = strokesRef.current.findIndex(s => s.id === editingTableId);
      if (idx !== -1) {
        const restored = JSON.parse(JSON.stringify(snapshotRef.current));
        delete restored._editingCell;
        strokesRef.current[idx] = restored;
      }
    }
    setEditingTableId(null);
    setEditingCell(null);
    setTempText('');
    snapshotRef.current = null;
    redraw();
  }, [editingTableId, strokesRef, redraw]);

  // Start editing a specific cell
  const startEditingCell = useCallback((tableId: string, r: number, c: number) => {
    if (editingTableId) {
      commitCellEdit();
    }

    const table = strokesRef.current?.find(s => s.id === tableId) as TableStroke | undefined;
    if (!table) return;

    // Save state snapshot of table before cell editing started (without _editingCell)
    const tableClean = JSON.parse(JSON.stringify(table));
    delete tableClean._editingCell;
    snapshotRef.current = tableClean;

    // Set transient editing state
    table._editingCell = { r, c };

    setEditingTableId(tableId);
    setEditingCell({ r, c });
    const cellVal = (table.cells && table.cells[r] && table.cells[r][c]) || '';
    setTempText(cellVal);
    redraw();
  }, [editingTableId, commitCellEdit, strokesRef, redraw]);

  // Create a brand new 2x2 table and enter editing on (0,0)
  const createAndEditTable = useCallback((wx: number, wy: number) => {
    const tableId = 'table_' + Math.random().toString(36).substr(2, 9);
    const newTable: TableStroke = {
      type: 'table',
      id: tableId,
      color: activeColor,
      size: strokeSize || 2,
      x: wx,
      y: wy,
      rows: 2,
      cols: 2,
      cells: [
        ['', ''],
        ['', ''],
      ],
      colWidths: [],
      rowHeights: [],
      hasHeaderRow: true,
      hasHeaderCol: false,
      _editingCell: { r: 0, c: 0 },
    };

    const updatedStrokes = [...(strokesRef.current || []), newTable];
    
    // We update strokes list
    if (strokesRef.current) {
      strokesRef.current.push(newTable);
    }

    const cleanTable = JSON.parse(JSON.stringify(newTable));
    delete cleanTable._editingCell;
    snapshotRef.current = cleanTable;

    pushUndo({
      type: 'add',
      idx: updatedStrokes.length - 1,
      stroke: cleanTable,
    });

    // Enter edit mode on (0, 0)
    setEditingTableId(tableId);
    setEditingCell({ r: 0, c: 0 });
    setTempText('');

    setActiveTool('select'); // switch back to selection tool after creation
    persistStrokes();
    redraw();
  }, [activeColor, strokeSize, strokesRef, pushUndo, setActiveTool, persistStrokes, redraw]);

  // Check if a coordinates hit a table cell and starts editing
  const handleCanvasClick = useCallback((wx: number, wy: number, ctx: CanvasRenderingContext2D | null): boolean => {
    if (!strokesRef.current) return false;

    // Search in reverse order (topmost first)
    for (let i = strokesRef.current.length - 1; i >= 0; i--) {
      const s = strokesRef.current[i];
      if (s.type === 'table') {
        const table = s as TableStroke;
        const layout = getTableLayout(table, ctx);

        const rx = wx - table.x;
        const ry = wy - table.y;

        if (rx >= 0 && rx <= layout.totalWidth && ry >= 0 && ry <= layout.totalHeight) {
          // Find cell row and column
          let cellC = -1;
          for (let c = 0; c < table.cols; c++) {
            const startX = layout.cellX[c];
            const endX = startX + layout.colWidths[c];
            if (rx >= startX && rx <= endX) {
              cellC = c;
              break;
            }
          }

          let cellR = -1;
          for (let r = 0; r < table.rows; r++) {
            const startY = layout.cellY[r];
            const endY = startY + layout.rowHeights[r];
            if (ry >= startY && ry <= endY) {
              cellR = r;
              break;
            }
          }

          if (cellC !== -1 && cellR !== -1) {
            startEditingCell(table.id!, cellR, cellC);
            return true;
          }
        }
      }
    }

    // Clicked outside any table cells
    if (editingTableId) {
      commitCellEdit();
      setEditingTableId(null);
      setEditingCell(null);
      setTempText('');
      redraw();
    }
    return false;
  }, [strokesRef, editingTableId, commitCellEdit, startEditingCell, redraw]);

  // Keyboard navigation and cell creation rules
  const handleCellNavigation = useCallback((key: string, shiftKey: boolean) => {
    if (!editingTableId || !editingCell) return;
    const table = findTable(editingTableId);
    if (!table) return;

    const { r, c } = editingCell;

    if (key === 'Tab') {
      if (shiftKey) {
        // Move left
        if (c > 0) {
          startEditingCell(editingTableId, r, c - 1);
        } else if (r > 0) {
          // move to last cell of previous row
          startEditingCell(editingTableId, r - 1, table.cols - 1);
        }
      } else {
        // Move right
        if (c < table.cols - 1) {
          startEditingCell(editingTableId, r, c + 1);
        } else {
          // We are on the last column. Check if we should append a column or wrap to the next row
          if (r < table.rows - 1) {
            // wrap to first cell of next row
            startEditingCell(editingTableId, r + 1, 0);
          } else {
            // Last cell of entire table! Let's APPEND a column dynamically
            const before = JSON.parse(JSON.stringify(table));
            table.cols += 1;
            table.cells.forEach(row => row.push(''));
            
            const after = JSON.parse(JSON.stringify(table));
            pushUndo({
              type: 'edit',
              before,
              after,
            });

            persistStrokes();
            startEditingCell(editingTableId, r, c + 1);
          }
        }
      }
    } else if (key === 'Enter') {
      if (!shiftKey) {
        // Move down
        if (r < table.rows - 1) {
          startEditingCell(editingTableId, r + 1, c);
        } else {
          // Last row! Let's APPEND a row dynamically
          const before = JSON.parse(JSON.stringify(table));
          table.rows += 1;
          table.cells.push(Array(table.cols).fill(''));

          const after = JSON.parse(JSON.stringify(table));
          pushUndo({
            type: 'edit',
            before,
            after,
          });

          persistStrokes();
          startEditingCell(editingTableId, r + 1, c);
        }
      }
    } else if (key === 'ArrowUp') {
      if (r > 0) {
        startEditingCell(editingTableId, r - 1, c);
      }
    } else if (key === 'ArrowDown') {
      if (r < table.rows - 1) {
        startEditingCell(editingTableId, r + 1, c);
      }
    } else if (key === 'ArrowLeft') {
      // Navigates left if caret is at index 0 (handled simply or always)
      if (c > 0) {
        startEditingCell(editingTableId, r, c - 1);
      }
    } else if (key === 'ArrowRight') {
      // Navigates right
      if (c < table.cols - 1) {
        startEditingCell(editingTableId, r, c + 1);
      }
    }
  }, [editingTableId, editingCell, findTable, startEditingCell, pushUndo, persistStrokes]);

  // Utility to toggle headers
  const toggleHeader = useCallback((type: 'row' | 'col', targetTableId?: string) => {
    const tableId = targetTableId || editingTableId;
    if (!tableId) return;
    const table = findTable(tableId);
    if (!table) return;

    const before = JSON.parse(JSON.stringify(table));
    if (type === 'row') {
      table.hasHeaderRow = !table.hasHeaderRow;
    } else {
      table.hasHeaderCol = !table.hasHeaderCol;
    }
    const after = JSON.parse(JSON.stringify(table));

    pushUndo({
      type: 'edit',
      before,
      after,
    });

    persistStrokes();
    redraw();
  }, [editingTableId, findTable, pushUndo, persistStrokes, redraw]);

  // Handle manual additions and deletions of columns/rows from the action panel or context menu
  const updateTableStructure = useCallback((
    action: 'add-row' | 'add-col' | 'delete-row' | 'delete-col',
    targetTableId?: string,
    targetCell?: { r: number; c: number } | null
  ) => {
    const tableId = targetTableId || editingTableId;
    if (!tableId) return;
    const table = findTable(tableId);
    if (!table) return;

    const cell = targetCell !== undefined ? targetCell : editingCell;
    const r = cell ? cell.r : table.rows - 1;
    const c = cell ? cell.c : table.cols - 1;
    const before = JSON.parse(JSON.stringify(table));

    if (action === 'add-row') {
      table.rows += 1;
      table.cells.splice(r + 1, 0, Array(table.cols).fill(''));
      const after = JSON.parse(JSON.stringify(table));
      pushUndo({ type: 'edit', before, after });
      persistStrokes();
      if (cell && tableId === editingTableId) {
        startEditingCell(tableId, r + 1, c);
      } else {
        redraw();
      }
    } else if (action === 'delete-row') {
      if (table.rows <= 1) return;
      table.rows -= 1;
      table.cells.splice(r, 1);
      const after = JSON.parse(JSON.stringify(table));
      pushUndo({ type: 'edit', before, after });
      persistStrokes();
      if (cell && tableId === editingTableId) {
        startEditingCell(tableId, Math.max(0, Math.min(r, table.rows - 1)), c);
      } else {
        redraw();
      }
    } else if (action === 'add-col') {
      table.cols += 1;
      table.cells.forEach(row => row.splice(c + 1, 0, ''));
      const after = JSON.parse(JSON.stringify(table));
      pushUndo({ type: 'edit', before, after });
      persistStrokes();
      if (cell && tableId === editingTableId) {
        startEditingCell(tableId, r, c + 1);
      } else {
        redraw();
      }
    } else if (action === 'delete-col') {
      if (table.cols <= 1) return;
      table.cols -= 1;
      table.cells.forEach(row => row.splice(c, 1));
      const after = JSON.parse(JSON.stringify(table));
      pushUndo({ type: 'edit', before, after });
      persistStrokes();
      if (cell && tableId === editingTableId) {
        startEditingCell(tableId, r, Math.max(0, Math.min(c, table.cols - 1)));
      } else {
        redraw();
      }
    }
  }, [editingTableId, editingCell, findTable, startEditingCell, pushUndo, persistStrokes, redraw]);

  const blurTableEdit = useCallback(() => {
    if (editingTableId) {
      commitCellEdit();
      setEditingTableId(null);
      setEditingCell(null);
      setTempText('');
      redraw();
    }
  }, [editingTableId, commitCellEdit, redraw]);

  return {
    editingTableId,
    editingCell,
    tempText,
    setTempText: handleLiveTextChange,
    commitCellEdit,
    cancelCellEdit,
    startEditingCell,
    createAndEditTable,
    handleCanvasClick,
    handleCellNavigation,
    toggleHeader,
    updateTableStructure,
    blurTableEdit,
    activeTable: editingTableId ? findTable(editingTableId) : null,
  };
};
