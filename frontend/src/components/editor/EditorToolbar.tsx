import { useRef } from 'react';
import {
  ChevronDown,
  CircleHelp,
  Download,
  FilePlus2,
  FolderOpen,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Play,
  Redo2,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Square,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface EditorToolbarProps {
  circuitName: string;
  onNameChange: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: (asNew?: boolean) => void;
  onImport: (file?: File) => void;
  onExportJson: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onRun: () => void;
  onStop: () => void;
  onReset: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  canStepBack: boolean;
  canStepForward: boolean;
  isRunning: boolean;
  isAutoUpdating: boolean;
  focusMode: boolean;
  onToggleFocus: () => void;
  onStartTour: () => void;
}

export function EditorToolbar({
  circuitName,
  onNameChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onImport,
  onExportJson,
  onExportSvg,
  onExportPng,
  onRun,
  onStop,
  onReset,
  onStepBack,
  onStepForward,
  canStepBack,
  canStepForward,
  isRunning,
  isAutoUpdating,
  focusMode,
  onToggleFocus,
  onStartTour,
}: EditorToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="flex flex-wrap items-center gap-2 border-b border-border bg-card/80 px-3 py-2 backdrop-blur-sm"
      data-tour="toolbar"
    >
      {/* Circuit Name */}
      <input
        value={circuitName}
        onChange={(e) => onNameChange(e.target.value)}
        aria-label="Circuit name"
        placeholder="Untitled circuit"
        data-testid="input-circuit-name"
        className="h-8 w-40 sm:w-48 rounded-lg border border-transparent bg-secondary/50 px-2.5 text-sm font-semibold text-foreground transition-colors hover:border-border focus:border-primary/60 focus:bg-background focus:outline-none"
      />

      <div className="h-5 w-px bg-border hidden sm:block" />

      {/* Undo / Redo */}
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo"
              data-testid="button-undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo (Ctrl/Cmd+Z)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo"
              data-testid="button-redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo (Ctrl/Cmd+Shift+Z)</TooltipContent>
        </Tooltip>
      </div>

      {/* File actions */}
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => fileInputRef.current?.click()}
          data-testid="button-import-circuit"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Open</span>
        </Button>
        <input
          type="file"
          accept=".json,application/json"
          ref={fileInputRef}
          hidden
          onChange={(e) => {
            onImport(e.target.files?.[0]);
            e.target.value = '';
          }}
          data-testid="input-import-file"
        />

        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => onSave(false)}
          data-testid="button-save-circuit"
        >
          <Save className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Save</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1 text-xs"
              data-testid="button-export-menu"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Export</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44">
            <DropdownMenuItem onClick={() => onSave(true)} data-testid="button-save-as">
              <FilePlus2 className="mr-2 h-3.5 w-3.5" /> Save as copy
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onExportJson} data-testid="button-export-json">
              <Download className="mr-2 h-3.5 w-3.5" /> Export JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportSvg} data-testid="button-export-circuit-svg">
              <ImageIcon className="mr-2 h-3.5 w-3.5" /> Diagram SVG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportPng} data-testid="button-export-circuit-png">
              <ImageIcon className="mr-2 h-3.5 w-3.5" /> Diagram PNG
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex-1" />

      {/* Auxiliary workspace controls */}
      <div className="hidden sm:flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={onStartTour}
              aria-label="Start guided tour"
            >
              <CircleHelp className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Guided walkthrough</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={onToggleFocus}
              aria-pressed={focusMode}
              aria-label={focusMode ? 'Show side panels' : 'Focus canvas'}
              data-testid="button-toggle-workspace-panels"
            >
              {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{focusMode ? 'Show panels' : 'Focus canvas'}</TooltipContent>
        </Tooltip>
      </div>

      <div className="h-5 w-px bg-border hidden sm:block" />

      {/* Simulation Controls */}
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onStepBack}
              disabled={!canStepBack}
              aria-label="Step backward"
              data-testid="button-step-back"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Step backward</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onStepForward}
              disabled={!canStepForward}
              aria-label="Step forward"
              data-testid="button-step-forward"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Step forward</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onStop}
              aria-label="Stop simulation"
              data-testid="button-stop-simulation"
            >
              <Square className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Clear / Stop results</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onReset}
              aria-label="Reset simulation"
              data-testid="button-reset-simulation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Reset simulation view</TooltipContent>
        </Tooltip>

        <Button
          size="sm"
          onClick={onRun}
          disabled={isRunning}
          data-testid="button-run-circuit"
          className="ml-1 h-8 gap-1.5 bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {isRunning ? 'Running…' : isAutoUpdating ? 'Updating…' : 'Run'}
        </Button>
      </div>
    </div>
  );
}
