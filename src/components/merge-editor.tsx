'use client';

import { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, ArrowRight, Check, Upload } from 'lucide-react';

type ConflictBlock = {
  type: 'unchanged' | 'conflict';
  lines?: string[];
  left?: string[];
  right?: string[];
};

export default function MergeEditor() {
  const [fileAContent, setFileAContent] = useState('// Upload or paste File A');
  const [fileBContent, setFileBContent] = useState('// Upload or paste File B');
  const [merged, setMerged] = useState('');
  const [conflictBlocks, setConflictBlocks] = useState<ConflictBlock[]>([]);

  const fileAInputRef = useRef<HTMLInputElement>(null);
  const fileBInputRef = useRef<HTMLInputElement>(null);

  const handleFileAUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileAContent(text);
    }
  };

  const handleFileBUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileBContent(text);
    }
  };
  
  useEffect(() => {
    const linesA = fileAContent.split('\n');
    const linesB = fileBContent.split('\n');
    
    // Naive diff to find first conflict for demo
    const newConflictBlocks: ConflictBlock[] = [];
    let i = 0, j = 0;
    
    while (i < linesA.length || j < linesB.length) {
      if (linesA[i] === linesB[j]) {
        if (newConflictBlocks.length > 0 && newConflictBlocks[newConflictBlocks.length - 1].type === 'unchanged') {
          newConflictBlocks[newConflictBlocks.length - 1].lines!.push(linesA[i]);
        } else {
          newConflictBlocks.push({ type: 'unchanged', lines: [linesA[i]] });
        }
        i++;
        j++;
      } else {
        const conflictStartA = i;
        const conflictStartB = j;
        let conflictEndA = i;
        let conflictEndB = j;
        
        // Find next sync point
        let foundSync = false;
        for(let a = conflictStartA; a < linesA.length && !foundSync; a++) {
            for(let b = conflictStartB; b < linesB.length; b++) {
                if(linesA[a] === linesB[b]) {
                    conflictEndA = a;
                    conflictEndB = b;
                    foundSync = true;
                    break;
                }
            }
        }

        if(!foundSync) {
            conflictEndA = linesA.length;
            conflictEndB = linesB.length;
        }

        newConflictBlocks.push({
            type: 'conflict',
            left: linesA.slice(conflictStartA, conflictEndA),
            right: linesB.slice(conflictStartB, conflictEndB),
        });

        i = conflictEndA;
        j = conflictEndB;
      }
    }

    setConflictBlocks(newConflictBlocks);
  }, [fileAContent, fileBContent]);

  useEffect(() => {
    setMerged(
      conflictBlocks
        .map((block) => {
          if (block.type === 'unchanged') {
            return block.lines!.join('\n');
          }
          if (block.left?.length === 0 && block.right?.length > 0) {
            return block.right.join('\n');
          }
          if (block.right?.length === 0 && block.left?.length > 0) {
            return block.left.join('\n');
          }
          return `<<<<<<< FILE A\n${block.left!.join('\n')}\n=======\n${block.right!.join('\n')}\n>>>>>>> FILE B`;
        })
        .join('\n')
    );
  }, [conflictBlocks]);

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
             <input type="file" ref={fileAInputRef} style={{display: 'none'}} onChange={handleFileAUpload} />
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold p-2 bg-muted rounded-t-md">File A</h3>
              <Button variant="outline" size="sm" onClick={() => fileAInputRef.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" /> Upload
              </Button>
            </div>
            <Textarea
              value={fileAContent}
              onChange={(e) => setFileAContent(e.target.value)}
              className="border rounded-md p-4 bg-muted/20 h-48"
            />
          </div>
          <div>
            <input type="file" ref={fileBInputRef} style={{display: 'none'}} onChange={handleFileBUpload} />
            <div className="flex justify-between items-center mb-2">
                <h3 className="font-semibold p-2 bg-muted rounded-t-md">File B</h3>
                <Button variant="outline" size="sm" onClick={() => fileBInputRef.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" /> Upload
                </Button>
            </div>
            <Textarea
              value={fileBContent}
              onChange={(e) => setFileBContent(e.target.value)}
              className="border rounded-md p-4 bg-muted/20 h-48"
            />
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
                      <pre className="font-mono text-sm whitespace-pre-wrap">{block.left!.join('\n')}</pre>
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
                      <pre className="font-mono text-sm whitespace-pre-wrap">{block.right!.join('\n')}</pre>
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
