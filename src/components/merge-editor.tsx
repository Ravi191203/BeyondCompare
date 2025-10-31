'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

const fileA = [
  'import React from "react";',
  'function App() {',
  '  // Version A change',
  '  return <h1>Hello World</h1>;',
  '}',
];
const fileB = [
  'import React from "react";',
  'function App() {',
  '  // Version B change',
  '  return <h1>Hello, Planet!</h1>;',
  '}',
];

const conflictBlocks = [
  {
    type: 'unchanged',
    lines: ['import React from "react";', 'function App() {'],
  },
  {
    type: 'conflict',
    left: ['  // Version A change', '  return <h1>Hello World</h1>;'],
    right: ['  // Version B change', '  return <h1>Hello, Planet!</h1>;'],
  },
  {
    type: 'unchanged',
    lines: ['}'],
  },
];

export default function MergeEditor() {
  const [merged, setMerged] = useState(() =>
    conflictBlocks
      .map((block) => {
        if (block.type === 'unchanged') {
          return block.lines.join('\n');
        }
        return `<<<<<<< FILE A\n${block.left!.join('\n')}\n=======\n${block.right!.join('\n')}\n>>>>>>> FILE B`;
      })
      .join('\n')
  );

  const resolveConflict = (left: string[], right: string[], choice: 'left' | 'right') => {
    const originalConflict = `<<<<<<< FILE A\n${left.join('\n')}\n=======\n${right.join('\n')}\n>>>>>>> FILE B`;
    const resolution = choice === 'left' ? left.join('\n') : right.join('\n');
    setMerged(merged.replace(originalConflict, resolution));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Interactive Merge Editor</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid lg:grid-cols-2 gap-4 font-mono text-sm">
          <div>
            <h3 className="font-semibold mb-2 p-2 bg-muted rounded-t-md">File A</h3>
            <div className="border rounded-b-md p-4 bg-muted/20">
              <pre>{fileA.join('\n')}</pre>
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-2 p-2 bg-muted rounded-t-md">File B</h3>
            <div className="border rounded-b-md p-4 bg-muted/20">
              <pre>{fileB.join('\n')}</pre>
            </div>
          </div>
        </div>

        {conflictBlocks.map((block, index) => {
          if (block.type === 'conflict' && merged.includes('<<<<<<<')) {
            return (
              <Card key={index} className="bg-muted/20">
                <CardHeader>
                  <CardTitle className="text-base font-medium">Resolve Conflict</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                    <div className="p-3 rounded bg-destructive/10">
                      <pre className="font-mono text-sm">{block.left!.join('\n')}</pre>
                    </div>
                    <div className="flex flex-col gap-2">
                      <Button size="sm" onClick={() => resolveConflict(block.left!, block.right!, 'left')}>
                        <ArrowLeft className="mr-2 h-4 w-4" /> Accept Left
                      </Button>
                      <Button size="sm" onClick={() => resolveConflict(block.left!, block.right!, 'right')}>
                        Accept Right <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                    <div className="p-3 rounded bg-accent/10">
                      <pre className="font-mono text-sm">{block.right!.join('\n')}</pre>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          }
          return null;
        })}

        <div>
          <h3 className="font-semibold mb-2 flex items-center gap-2">
            Merged Result
            {!merged.includes('<<<<<<<') && (
              <span className="flex items-center gap-1 text-sm text-accent font-medium">
                <Check className="h-4 w-4 text-green-400" /> All conflicts resolved
              </span>
            )}
          </h3>
          <Textarea
            value={merged}
            onChange={(e) => setMerged(e.target.value)}
            className="font-mono text-sm h-64"
            aria-label="Merged result text area"
          />
        </div>
      </CardContent>
    </Card>
  );
}
