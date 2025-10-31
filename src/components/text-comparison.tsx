import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload } from 'lucide-react';

const createDiff = () => [
  { type: 'modified', left: 'const express = require("express");', right: 'import express from "express";', leftNum: 1, rightNum: 1 },
  { type: 'unchanged', text: 'const app = express();', leftNum: 2, rightNum: 2 },
  { type: 'modified', left: 'const port = 3000;', right: 'const port = process.env.PORT || 3001;', leftNum: 3, rightNum: 3 },
  { type: 'unchanged', text: '', leftNum: 4, rightNum: 4 },
  { type: 'unchanged', text: 'app.get("/", (req, res) => {', leftNum: 5, rightNum: 5 },
  { type: 'modified', left: '  res.send("Hello, World!");', right: '  res.json({ message: "Hello, World!" });', leftNum: 6, rightNum: 6 },
  { type: 'unchanged', text: '});', leftNum: 7, rightNum: 7 },
  { type: 'unchanged', text: '', leftNum: 8, rightNum: 8 },
  { type: 'unchanged', text: 'app.listen(port, () => {', leftNum: 9, rightNum: 9 },
  { type: 'modified', left: '  console.log(`Server listening on port ${port}`);', right: '  console.log(`Server running on port ${port}`);', leftNum: 10, rightNum: 10 },
  { type: 'unchanged', text: '});', leftNum: 11, rightNum: 11 },
];

export default function TextComparison() {
  const diffs = createDiff();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Text File Comparison</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Upload File A
          </Button>
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Upload File B
          </Button>
        </div>
        <div className="grid grid-cols-[auto,1fr,auto,1fr] border rounded-lg overflow-hidden font-mono text-sm">
            <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold col-span-2 text-center">File A</div>
            <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold col-span-2 text-center border-l">File B</div>
            
            {/* Line numbers for File A */}
            <div className="bg-muted/20 select-none text-muted-foreground text-right border-r">
              {diffs.map((line, index) => (
                <div key={`ln-a-${index}`} className={`px-2 min-h-[1.75rem] flex items-center justify-end ${line.type === 'modified' ? 'bg-destructive/10' : ''}`}>
                  {line.leftNum}
                </div>
              ))}
            </div>

            {/* Content for File A */}
            <div className="bg-background">
              {diffs.map((line, index) => (
                <div key={`text-a-${index}`} className={`px-2 min-h-[1.75rem] flex items-center ${line.type === 'modified' ? 'bg-destructive/10' : ''}`}>
                  <pre className="whitespace-pre-wrap">{line.type === 'modified' ? line.left : line.text}</pre>
                </div>
              ))}
            </div>

            {/* Line numbers for File B */}
            <div className="bg-muted/20 select-none text-muted-foreground text-right border-x">
              {diffs.map((line, index) => (
                <div key={`ln-b-${index}`} className={`px-2 min-h-[1.75rem] flex items-center justify-end ${line.type === 'modified' ? 'bg-accent/10' : ''}`}>
                  {line.rightNum}
                </div>
              ))}
            </div>

            {/* Content for File B */}
            <div className="bg-background">
              {diffs.map((line, index) => (
                <div key={`text-b-${index}`} className={`px-2 min-h-[1.75rem] flex items-center ${line.type === 'modified' ? 'bg-accent/10' : ''}`}>
                  <pre className="whitespace-pre-wrap">{line.type === 'modified' ? line.right : line.text}</pre>
                </div>
              ))}
            </div>
        </div>
      </CardContent>
    </Card>
  );
}
