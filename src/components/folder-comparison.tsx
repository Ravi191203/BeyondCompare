'use client';

import { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, File, FilePlus, FileMinus, FileDiff, ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';

type FileStatus = 'added' | 'deleted' | 'modified' | 'unchanged';

type FileEntry = {
  name: string;
  status: FileStatus;
};

// A simplified representation of a file that is JSON-serializable
type StorableFile = {
    name: string;
    content: string; // base64 encoded
    type: string;
    lastModified: number;
}

const fileToStorable = async (file: File): Promise<StorableFile> => {
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
        reader.onload = (event) => {
            const result = event.target?.result as string;
            // result is data:...,base64,..... - we want only the base64 part
            const content = result.substring(result.indexOf(',') + 1);
            resolve({
                name: file.name,
                content: content,
                type: file.type,
                lastModified: file.lastModified,
            });
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}

const storableToFile = (storable: StorableFile): File => {
    const byteString = atob(storable.content);
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
    }
    const blob = new Blob([ab], { type: storable.type });
    return new File([blob], storable.name, { lastModified: storable.lastModified });
}

const isTextFile = (file: File) => {
  return file.type.startsWith('text/') || file.type === 'application/json' || file.type === 'application/xml';
}

const areBuffersEqual = (buf1: ArrayBuffer, buf2: ArrayBuffer) => {
  if (buf1.byteLength !== buf2.byteLength) return false;
  const view1 = new Uint8Array(buf1);
  const view2 = new Uint8Array(buf2);
  for (let i = 0; i < view1.length; i++) {
    if (view1[i] !== view2[i]) return false;
  }
  return true;
};

const FileIcon = ({ status }: { status: string }) => {
  switch (status) {
    case 'added':
      return <FilePlus className="h-5 w-5 text-accent" />;
    case 'deleted':
      return <FileMinus className="h-5 w-5 text-destructive" />;
    case 'modified':
      return <FileDiff className="h-5 w-5 text-blue-500" />;
    default:
      return <File className="h-5 w-5 text-muted-foreground" />;
  }
};

const FileItem = ({ name, status, onCopy }: { name: string; status: FileStatus; onCopy: (direction: 'left' | 'right') => void; }) => {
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
    case 'modified':
      bgClass = 'bg-blue-500/10';
      break;
    default:
      bgClass = '';
  }

  return (
    <div className={`flex items-center gap-3 p-2 rounded-md ${bgClass} group`}>
      <FileIcon status={status} />
      <span className={`flex-1 truncate ${textClass}`}>{name}</span>
      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
        {status === 'added' && (
          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy('left')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        {status === 'deleted' && (
          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy('right')}>
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        {status === 'modified' && (
          <>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy('left')}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy('right')}>
                <ArrowRight className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default function FolderComparison() {
  const [folderA, setFolderA] = useState<File[]>([]);
  const [folderB, setFolderB] = useState<File[]>([]);
  const [comparison, setComparison] = useState<FileEntry[]>([]);
  const [folderAName, setFolderAName] = useState('folder-a');
  const [folderBName, setFolderBName] = useState('folder-b');
  const [filter, setFilter] = useState<'all' | 'diff'>('all');

  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
        const storedA = sessionStorage.getItem('folderComparisonA');
        const storedB = sessionStorage.getItem('folderComparisonB');

        if(storedA) {
            const parsedA: StorableFile[] = JSON.parse(storedA);
            const filesA = parsedA.map(storableToFile);
            setFolderA(filesA);
            if (filesA.length > 0) setFolderAName(sessionStorage.getItem('folderComparisonAName') || 'folder-a');
        }

        if(storedB) {
            const parsedB: StorableFile[] = JSON.parse(storedB);
            const filesB = parsedB.map(storableToFile);
            setFolderB(filesB);
            if (filesB.length > 0) setFolderBName(sessionStorage.getItem('folderComparisonBName') || 'folder-b');
        }
    } catch (error) {
        console.error("Failed to load files from session storage:", error);
        sessionStorage.removeItem('folderComparisonA');
        sessionStorage.removeItem('folderComparisonB');
        sessionStorage.removeItem('folderComparisonAName');
        sessionStorage.removeItem('folderComparisonBName');
    }
  }, []);

  useEffect(() => {
    compareFolders(folderA, folderB);
    
    const saveFolders = async () => {
        try {
            const storableA = await Promise.all(folderA.map(fileToStorable));
            const storableB = await Promise.all(folderB.map(fileToStorable));
            sessionStorage.setItem('folderComparisonA', JSON.stringify(storableA));
            sessionStorage.setItem('folderComparisonB', JSON.stringify(storableB));
            sessionStorage.setItem('folderComparisonAName', folderAName);
            sessionStorage.setItem('folderComparisonBName', folderBName);
        } catch (error) {
            console.error("Failed to save files to session storage:", error);
        }
    };
    if (folderA.length > 0 || folderB.length > 0) {
        saveFolders();
    }

  }, [folderA, folderB, folderAName, folderBName]);

  const handleFileUpload = (
    e: ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<File[]>>,
    nameSetter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const fileArray = Array.from(files);
      setter(fileArray);
      const firstFile = files[0];
      if (firstFile.webkitRelativePath) {
        nameSetter(firstFile.webkitRelativePath.split('/')[0]);
      } else {
        nameSetter(files.length > 1 ? 'multiple-files' : firstFile.name);
      }
    }
  };

  const compareFolders = async (filesA: File[], filesB: File[]) => {
    if (filesA.length === 0 && filesB.length === 0) {
        setComparison([]);
        return;
    }
    const fileMapA = new Map(filesA.map((f) => [f.name, f]));
    const fileMapB = new Map(filesB.map((f) => [f.name, f]));
    const allFileNames = new Set([...fileMapA.keys(), ...fileMapB.keys()]);

    const newComparison: FileEntry[] = [];

    for (const name of allFileNames) {
      const inA = fileMapA.has(name);
      const inB = fileMapB.has(name);

      if (inA && inB) {
        const fileA = fileMapA.get(name)!;
        const fileB = fileMapB.get(name)!;

        if (fileA.size !== fileB.size) {
            newComparison.push({ name, status: 'modified' });
            continue;
        }
        
        if (isTextFile(fileA) && isTextFile(fileB)) {
            try {
              const contentA = await fileA.text();
              const contentB = await fileB.text();
              if (contentA !== contentB) {
                  newComparison.push({ name, status: 'modified' });
              } else {
                  newComparison.push({ name, status: 'unchanged' });
              }
            } catch (e) {
               newComparison.push({ name, status: 'modified' }); // Fallback for files that look like text but aren't
            }
        } else {
            const bufferA = await fileA.arrayBuffer();
            const bufferB = await fileB.arrayBuffer();
            if (!areBuffersEqual(bufferA, bufferB)) {
                newComparison.push({ name, status: 'modified' });
            } else {
                newComparison.push({ name, status: 'unchanged' });
            }
        }
      } else if (inA) {
        newComparison.push({ name, status: 'deleted' });
      } else {
        newComparison.push({ name, status: 'added' });
      }
    }

    setComparison(newComparison.sort((a,b) => a.name.localeCompare(b.name)));
  };

  const handleCopy = (fileName: string, direction: 'left' | 'right') => {
    let newA = [...folderA];
    let newB = [...folderB];
    
    if (direction === 'left') { // copy from B to A
        const fileToCopy = folderB.find(f => f.name === fileName);
        if (fileToCopy) {
            const existingIndex = newA.findIndex(f => f.name === fileName);
            if (existingIndex !== -1) {
                newA[existingIndex] = fileToCopy;
            } else {
                newA.push(fileToCopy);
                newA.sort((a,b) => a.name.localeCompare(b.name));
            }
        }
    } else { // copy from A to B
        const fileToCopy = folderA.find(f => f.name === fileName);
        if(fileToCopy) {
            const existingIndex = newB.findIndex(f => f.name === fileName);
            if(existingIndex !== -1) {
                newB[existingIndex] = fileToCopy;
            } else {
                newB.push(fileToCopy);
                newB.sort((a,b) => a.name.localeCompare(b.name));
            }
        }
    }
    setFolderA(newA);
    setFolderB(newB);
  }

  const handleClear = () => {
    setFolderA([]);
    setFolderB([]);
    setFolderAName('folder-a');
    setFolderBName('folder-b');
    setComparison([]);
    sessionStorage.removeItem('folderComparisonA');
    sessionStorage.removeItem('folderComparisonB');
    sessionStorage.removeItem('folderComparisonAName');
    sessionStorage.removeItem('folderComparisonBName');
    if (fileInputARef.current) fileInputARef.current.value = '';
    if (fileInputBRef.current) fileInputBRef.current.value = '';
  };


  const filteredComparison =
    filter === 'diff'
      ? comparison.filter((f) => f.status !== 'unchanged')
      : comparison;

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
            <CardTitle>Folder Comparison</CardTitle>
            <Button variant="ghost" size="sm" onClick={handleClear} disabled={folderA.length === 0 && folderB.length === 0}>
                <Trash2 className="mr-2 h-4 w-4" /> Clear All
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex justify-center gap-2 mb-6">
            <Button variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All</Button>
            <Button variant={filter === 'diff' ? 'default' : 'outline'} onClick={() => setFilter('diff')}>Diff</Button>
        </div>
        <div className="grid md:grid-cols-2 gap-8">
          <div className="flex flex-col gap-4">
            <input
              type="file"
              ref={fileInputARef}
              multiple
              // @ts-ignore
              webkitdirectory="true"
              directory="true"
              style={{ display: 'none' }}
              onChange={(e) => handleFileUpload(e, setFolderA, setFolderAName)}
            />
            <Button variant="outline" onClick={() => fileInputARef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Folder A
            </Button>
            <Card className="flex-1 bg-muted/20 min-h-[200px]">
              <CardHeader>
                <CardTitle className="text-lg font-medium">{folderAName}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 font-mono text-sm">
                {filteredComparison
                  .filter((f) => f.status !== 'added')
                  .map((file) => (
                    <FileItem key={file.name + '-a'} {...file} onCopy={(dir) => handleCopy(file.name, dir)} />
                  ))}
              </CardContent>
            </Card>
          </div>
          <div className="flex flex-col gap-4">
             <input
              type="file"
              ref={fileInputBRef}
              multiple
              // @ts-ignore
              webkitdirectory="true"
              directory="true"
              style={{ display: 'none' }}
              onChange={(e) => handleFileUpload(e, setFolderB, setFolderBName)}
            />
            <Button variant="outline" onClick={() => fileInputBRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Folder B
            </Button>
            <Card className="flex-1 bg-muted/20 min-h-[200px]">
              <CardHeader>
                <CardTitle className="text-lg font-medium">{folderBName}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 font-mono text-sm">
                 {filteredComparison
                  .filter((f) => f.status !== 'deleted')
                  .map((file) => (
                    <FileItem key={file.name + '-b'} {...file} onCopy={(dir) => handleCopy(file.name, dir)}/>
                  ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
