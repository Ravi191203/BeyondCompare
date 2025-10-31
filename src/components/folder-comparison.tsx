'use client';

import { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, File, FilePlus, FileMinus, FileDiff, ArrowLeft, ArrowRight, Trash2, Folder as FolderIcon, FolderOpen } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';


type FileStatus = 'added' | 'deleted' | 'modified' | 'unchanged';

type TreeNode = {
  name: string;
  path: string;
  type: 'file' | 'folder';
  status: FileStatus;
  children?: TreeNode[];
  file?: File;
};

// A simplified representation of a file that is JSON-serializable
type StorableFile = {
    relativePath: string;
    content: string; // base64 encoded
    type: string;
    lastModified: number;
}

const fileToStorable = async (file: File): Promise<StorableFile> => {
    const content = await file.text();
    return {
      // @ts-ignore
      relativePath: file.webkitRelativePath || file.name,
      content: btoa(unescape(encodeURIComponent(content))),
      type: file.type,
      lastModified: file.lastModified,
    };
};

const storableToFile = (storable: StorableFile): File => {
    const decodedContent = decodeURIComponent(escape(atob(storable.content)));
    const blob = new Blob([decodedContent], { type: storable.type });
    const file = new File([blob], storable.relativePath.split('/').pop() || '', { lastModified: storable.lastModified });
    // @ts-ignore
    file.webkitRelativePath = storable.relativePath;
    return file;
}

const isTextFile = (file: File) => {
  return file.type.startsWith('text/') || file.type === 'application/json' || file.type === 'application/xml' || !file.type;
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

const buildFileTree = (files: File[], status: FileStatus): TreeNode => {
  const root: TreeNode = { name: 'root', path: '', type: 'folder', status: 'unchanged', children: [] };

  files.forEach(file => {
    // @ts-ignore
    const path = file.webkitRelativePath || file.name;
    const parts = path.split('/');
    let currentNode = root;

    parts.forEach((part, index) => {
      let childNode = currentNode.children?.find(child => child.name === part);

      if (!childNode) {
        const isLastPart = index === parts.length - 1;
        childNode = {
          name: part,
          path: parts.slice(0, index + 1).join('/'),
          type: isLastPart ? 'file' : 'folder',
          status,
          children: isLastPart ? undefined : [],
          file: isLastPart ? file : undefined,
        };
        currentNode.children?.push(childNode);
      }
      if (childNode.type === 'folder'){
        currentNode = childNode;
      }
    });
  });

  return root;
};

const mergeTrees = (treeA: TreeNode, treeB: TreeNode): TreeNode => {
    const mergedRoot: TreeNode = { name: 'root', path: '', type: 'folder', status: 'unchanged', children: [] };
    const allPaths = new Set([...(treeA.children || []).map(c => c.path), ...(treeB.children || []).map(c => c.path)]);
    
    const findNode = (tree: TreeNode, path: string): TreeNode | undefined => {
        const parts = path.split('/');
        let current = tree;
        for (const part of parts) {
            const found = current.children?.find(c => c.name === part);
            if (!found) return undefined;
            if (found.path === path) return found;
             if (found.type === 'folder'){
                current = found;
            }
        }
        return undefined;
    }

    allPaths.forEach(path => {
        const nodeA = findNode(treeA, path);
        const nodeB = findNode(treeB, path);

        if (nodeA && !nodeB) {
            // Deleted
            const deletedNode: TreeNode = { ...nodeA, status: 'deleted' };
            mergedRoot.children?.push(deletedNode);
        } else if (!nodeA && nodeB) {
            // Added
            const addedNode: TreeNode = { ...nodeB, status: 'added' };
            mergedRoot.children?.push(addedNode);
        } else if (nodeA && nodeB) {
            // Potentially modified or unchanged
            if (nodeA.type === 'folder') {
                const mergedChildren = mergeTrees(nodeA, nodeB);
                let folderStatus: FileStatus = 'unchanged';
                const checkStatus = (node: TreeNode) => {
                    if (node.status !== 'unchanged') folderStatus = 'modified';
                    node.children?.forEach(checkStatus);
                }
                mergedChildren.children?.forEach(checkStatus);
                
                mergedRoot.children?.push({ ...nodeA, status: folderStatus, children: mergedChildren.children });
            } else {
                 mergedRoot.children?.push({ ...nodeA, status: 'modified', file: nodeA.file }); // placeholder for async check
            }
        }
    });

    return mergedRoot;
}


const TreeView = ({ nodes, onCopy, onCompareFile, side }: { nodes: TreeNode[], onCopy: (path: string, direction: 'left' | 'right') => void, onCompareFile: (path: string) => void, side: 'left' | 'right' }) => {
  if (!nodes || nodes.length === 0) {
    return <div className="p-2 text-muted-foreground text-sm">No files or folders.</div>;
  }

  const getStatusClasses = (status: FileStatus) => {
    switch (status) {
      case 'added': return 'bg-accent/10';
      case 'deleted': return 'bg-destructive/10';
      case 'modified': return 'bg-blue-500/10';
      default: return '';
    }
  };
  
  const getIcon = (node: TreeNode, isOpen: boolean) => {
    if (node.type === 'folder') {
      return isOpen ? <FolderOpen className="h-5 w-5 text-yellow-500" /> : <FolderIcon className="h-5 w-5 text-yellow-500" />;
    }
    switch (node.status) {
      case 'added': return <FilePlus className="h-5 w-5 text-accent" />;
      case 'deleted': return <FileMinus className="h-5 w-5 text-destructive" />;
      case 'modified': return <FileDiff className="h-5 w-5 text-blue-500" />;
      default: return <File className="h-5 w-5 text-muted-foreground" />;
    }
  };


  return (
    <div className="space-y-1">
      {nodes.map(node => (
        <div key={node.path}>
          {node.type === 'folder' ? (
            <Collapsible>
              <div className={`flex items-center gap-2 p-1 rounded-md group ${getStatusClasses(node.status)}`}>
                <CollapsibleTrigger asChild>
                    <button className="flex items-center gap-2 flex-1 text-left">
                        {(isOpen) => getIcon(node, isOpen)}
                        <span className="truncate">{node.name}</span>
                    </button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="pl-6 border-l border-dashed ml-2">
                <TreeView nodes={node.children || []} onCopy={onCopy} onCompareFile={onCompareFile} side={side} />
              </CollapsibleContent>
            </Collapsible>
          ) : (
            <div className={`flex items-center gap-2 p-1 rounded-md group ${getStatusClasses(node.status)}`}>
               {getIcon(node, false)}
               <button onClick={() => onCompareFile(node.path)} className="flex-1 truncate text-left">
                <span className={`${node.status === 'deleted' ? 'line-through opacity-70' : ''}`}>{node.name}</span>
               </button>
               <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                {((side === 'right' && (node.status === 'added' || node.status === 'modified')) || (side === 'left' && node.status === 'deleted')) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy(node.path, 'left')} title="Copy to Left">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                {((side === 'left' && (node.status === 'deleted' || node.status === 'modified')) || (side === 'right' && node.status === 'added')) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onCopy(node.path, 'right')} title="Copy to Right">
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};


export default function FolderComparison({ onCompareFile }: { onCompareFile: (fileA: File | null, fileB: File | null) => void }) {
  const [folderA, setFolderA] = useState<File[]>([]);
  const [folderB, setFolderB] = useState<File[]>([]);
  const [comparisonTree, setComparisonTree] = useState<TreeNode | null>(null);
  const [folderAName, setFolderAName] = useState('folder-a');
  const [folderBName, setFolderBName] = useState('folder-b');
  const [filter, setFilter] = useState<'all' | 'diff'>('all');

  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadFolders = async () => {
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
    };
    loadFolders();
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
      // @ts-ignore
      if (firstFile.webkitRelativePath) {
        // @ts-ignore
        nameSetter(firstFile.webkitRelativePath.split('/')[0]);
      } else {
        nameSetter(files.length > 1 ? 'multiple-files' : firstFile.name);
      }
    }
  };

  const compareFolders = async (filesA: File[], filesB: File[]) => {
    const treeA = buildFileTree(filesA, 'deleted');
    const treeB = buildFileTree(filesB, 'added');
    
    const fileMapA = new Map(filesA.map(f => [(f as any).webkitRelativePath || f.name, f]));
    const fileMapB = new Map(filesB.map(f => [(f as any).webkitRelativePath || f.name, f]));

    const mergedTree = mergeTrees(treeA, treeB);

    const updateStatuses = async (node: TreeNode) => {
        if (node.status === 'modified' && node.type === 'file') {
            const fileA = fileMapA.get(node.path)!;
            const fileB = fileMapB.get(node.path)!;
             if (fileA.size !== fileB.size) {
                node.status = 'modified';
            } else if (isTextFile(fileA) && isTextFile(fileB)) {
                try {
                    const contentA = await fileA.text();
                    const contentB = await fileB.text();
                    node.status = contentA === contentB ? 'unchanged' : 'modified';
                } catch {
                    node.status = 'modified';
                }
            } else {
                try {
                    const bufferA = await fileA.arrayBuffer();
                    const bufferB = await fileB.arrayBuffer();
                    node.status = areBuffersEqual(bufferA, bufferB) ? 'unchanged' : 'modified';
                } catch {
                    node.status = 'modified';
                }
            }
        }
        if (node.children) {
            for (const child of node.children) {
                await updateStatuses(child);
            }
             if (node.type === 'folder') {
                const hasChanges = node.children.some(child => child.status !== 'unchanged');
                if (hasChanges) {
                    node.status = 'modified';
                } else {
                    node.status = 'unchanged';
                }
            }
        }
    };

    await updateStatuses(mergedTree);
    setComparisonTree(mergedTree);
  };
  
  const handleCopy = (path: string, direction: 'left' | 'right') => {
    let newA = [...folderA];
    let newB = [...folderB];
    
    if (direction === 'left') { // copy from B to A
        const fileToCopy = folderB.find(f => ((f as any).webkitRelativePath || f.name) === path);
        if (fileToCopy) {
            const existingIndex = newA.findIndex(f => ((f as any).webkitRelativePath || f.name) === path);
            if (existingIndex !== -1) {
                newA[existingIndex] = fileToCopy;
            } else {
                newA.push(fileToCopy);
            }
        }
    } else { // copy from A to B
        const fileToCopy = folderA.find(f => ((f as any).webkitRelativePath || f.name) === path);
        if(fileToCopy) {
            const existingIndex = newB.findIndex(f => ((f as any).webkitRelativePath || f.name) === path);
            if(existingIndex !== -1) {
                newB[existingIndex] = fileToCopy;
            } else {
                newB.push(fileToCopy);
            }
        }
    }
    setFolderA(newA);
    setFolderB(newB);
  }

  const handleCompareFileClick = (path: string) => {
    const fileA = folderA.find(f => ((f as any).webkitRelativePath || f.name) === path) || null;
    const fileB = folderB.find(f => ((f as any).webkitRelativePath || f.name) === path) || null;
    if (fileA && !isTextFile(fileA) || fileB && !isTextFile(fileB)) {
        alert("Cannot compare binary files in the text editor.");
        return;
    }
    onCompareFile(fileA, fileB);
  };

  const handleClear = () => {
    setFolderA([]);
    setFolderB([]);
    setFolderAName('folder-a');
    setFolderBName('folder-b');
    setComparisonTree(null);
    sessionStorage.removeItem('folderComparisonA');
    sessionStorage.removeItem('folderComparisonB');
    sessionStorage.removeItem('folderComparisonAName');
    sessionStorage.removeItem('folderComparisonBName');
    if (fileInputARef.current) fileInputARef.current.value = '';
    if (fileInputBRef.current) fileInputBRef.current.value = '';
  };

  const filterTree = (node: TreeNode, currentFilter: 'all' | 'diff'): TreeNode | null => {
    if (currentFilter === 'all') return node;

    if (node.status !== 'unchanged') {
        if (node.type === 'folder' && node.children) {
            const filteredChildren = node.children.map(child => filterTree(child, currentFilter)).filter(Boolean) as TreeNode[];
            return { ...node, children: filteredChildren };
        }
        return node;
    }
    // If a folder is unchanged, we still need to check its children
    if (node.type === 'folder' && node.children) {
        const filteredChildren = node.children.map(child => filterTree(child, currentFilter)).filter(Boolean) as TreeNode[];
        if (filteredChildren.length > 0) {
            return { ...node, status: 'modified', children: filteredChildren };
        }
    }

    return null;
  }
  
  const getVisibleNodes = (tree: TreeNode | null, side: 'left' | 'right') => {
    if (!tree) return [];
    
    const filteredRoot = filterTree(tree, filter);
    if (!filteredRoot) return [];

    return filteredRoot.children?.filter(node => {
      if (side === 'left') return node.status !== 'added';
      if (side === 'right') return node.status !== 'deleted';
      return true;
    }) || [];
  };

  const leftNodes = getVisibleNodes(comparisonTree, 'left');
  const rightNodes = getVisibleNodes(comparisonTree, 'right');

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
              <CardContent className="font-mono text-sm">
                 <TreeView nodes={leftNodes} onCopy={handleCopy} onCompareFile={handleCompareFileClick} side="left" />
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
              <CardContent className="font-mono text-sm">
                 <TreeView nodes={rightNodes} onCopy={handleCopy} onCompareFile={handleCompareFileClick} side="right" />
              </CardContent>
            </Card>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
