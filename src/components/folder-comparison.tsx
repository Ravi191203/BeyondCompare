import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, File, FilePlus, FileMinus } from 'lucide-react';

const folder1 = [
  { name: 'index.html', status: 'unchanged' },
  { name: 'styles/main.css', status: 'unchanged' },
  { name: 'README.md', status: 'deleted' },
];

const folder2 = [
  { name: 'index.html', status: 'unchanged' },
  { name: 'styles/main.css', status: 'unchanged' },
  { name: 'scripts/utils.js', status: 'added' },
];

const FileIcon = ({ status }: { status: string }) => {
  switch (status) {
    case 'added':
      return <FilePlus className="h-5 w-5 text-accent" />;
    case 'deleted':
      return <FileMinus className="h-5 w-5 text-destructive" />;
    default:
      return <File className="h-5 w-5 text-muted-foreground" />;
  }
};

const FileItem = ({ name, status }: { name: string; status: string }) => {
  let bgClass = '';
  let textClass = '';
  switch (status) {
    case 'added':
      bgClass = 'bg-accent/10';
      break;
    case 'deleted':
      bgClass = 'bg-destructive/10';
      textClass = 'line-through opacity-70';
      break;
    default:
      bgClass = '';
  }

  return (
    <div className={`flex items-center gap-3 p-2 rounded-md ${bgClass}`}>
      <FileIcon status={status} />
      <span className={`flex-1 truncate ${textClass}`}>{name}</span>
    </div>
  );
};

export default function FolderComparison() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Folder Comparison</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid md:grid-cols-2 gap-8">
          <div className="flex flex-col gap-4">
            <Button variant="outline">
              <Upload className="mr-2 h-4 w-4" />
              Upload Folder A
            </Button>
            <Card className="flex-1 bg-muted/20">
              <CardHeader>
                <CardTitle className="text-lg font-medium">folder-a</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 font-mono text-sm">
                {folder1.map((file) => (
                  <FileItem key={file.name} {...file} />
                ))}
              </CardContent>
            </Card>
          </div>
          <div className="flex flex-col gap-4">
            <Button variant="outline">
              <Upload className="mr-2 h-4 w-4" />
              Upload Folder B
            </Button>
            <Card className="flex-1 bg-muted/20">
              <CardHeader>
                <CardTitle className="text-lg font-medium">folder-b</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 font-mono text-sm">
                {folder2.map((file) => (
                  <FileItem key={file.name} {...file} />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
