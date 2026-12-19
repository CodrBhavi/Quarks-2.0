import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { ArrowDownToLine, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface CodePanelProps {
  codeTab: 'qasm' | 'python';
  onTabChange: (tab: 'qasm' | 'python') => void;
  code: string;
  onCopy: () => void;
  onDownload: () => void;
  theme: 'light' | 'dark';
  onChange: (code: string) => void;
  onApply: () => void;
  onReset: () => void;
  validation: string;
  dirty: boolean;
  valid: boolean;
}

export function CodePanel({ codeTab, onTabChange, code, onCopy, onDownload, theme, onChange, onApply, onReset, validation, dirty, valid }: CodePanelProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-secondary/60 p-0.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={codeTab === 'qasm'}
            onClick={() => onTabChange('qasm')}
            data-testid="tab-openqasm"
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              codeTab === 'qasm'
                ? 'bg-background text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            OpenQASM 3
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={codeTab === 'python'}
            onClick={() => onTabChange('python')}
            data-testid="tab-python"
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              codeTab === 'python'
                ? 'bg-background text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Python
          </button>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={onCopy}
                aria-label="Copy generated code"
                data-testid="button-copy-code"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy code</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={onDownload}
                aria-label="Download generated code"
                data-testid="button-download-code"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Download .{codeTab === 'qasm' ? 'qasm' : 'py'}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-1.5 text-[10.5px] text-muted-foreground border-b border-border/60 bg-secondary/20">
        <span>{codeTab === 'qasm' ? 'Edit and apply to the circuit' : 'Generated live from circuit model'}</span>
        <span className="font-mono uppercase">{codeTab === 'qasm' ? 'OPENQASM 3.0' : 'QISKIT STYLE'}</span>
      </div>

      <div className="flex-1 overflow-auto text-xs" data-testid="code-generated">
        <CodeMirror
          value={code}
          height="100%"
          readOnly={codeTab !== 'qasm'}
          onChange={onChange}
          theme={theme === 'dark' ? 'dark' : 'light'}
          extensions={codeTab === 'python' ? [python()] : []}
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
          }}
          className="h-full font-mono text-[12px]"
        />
      </div>
      {codeTab === 'qasm' && (
        <div className="space-y-2 border-t border-border px-3 py-2">
          <p role="status" className="text-xs text-muted-foreground">{validation}</p>
          <div className="flex gap-2">
            <Button size="sm" disabled={!dirty || !valid} onClick={onApply}>Apply</Button>
            <Button size="sm" variant="outline" disabled={!dirty} onClick={onReset}>Reset</Button>
          </div>
        </div>
      )}
    </div>
  );
}
