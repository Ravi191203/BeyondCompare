'use client';

import { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, File as FileIcon, FilePlus, FileMinus, FileDiff, ArrowLeft, ArrowRight, Trash2, Folder as FolderIcon, FolderOpen } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import DiffViewer from '@/components/diff-viewer';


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
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
        reader.onload = (event) => {
            const result = event.target?.result as string;
            // Ensure we only get the base64 part
            const content = result.substring(result.indexOf(',') + 1);
            resolve({
                // @ts-ignore
                relativePath: file.webkitRelativePath || file.name,
                content: content,
                type: file.type,
                lastModified: file.lastModified,
            });
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
};

const storableToFile = (storable: StorableFile): File => {
    try {
        const byteString = atob(storable.content);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
            ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: storable.type });
        const file = new File([blob], storable.relativePath.split('/').pop() || '', { lastModified: storable.lastModified });
        // @ts-ignore
        file.webkitRelativePath = storable.relativePath;
        return file;
    } catch (e) {
        // Fallback for files that might not be base64 encoded correctly from older session data
        const blob = new Blob([storable.content], { type: storable.type });
        const file = new File([blob], storable.relativePath.split('/').pop() || '', { lastModified: storable.lastModified });
        // @ts-ignore
        file.webkitRelativePath = storable.relativePath;
        return file;
    }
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
      const isLastPart = index === parts.length - 1;
      const currentPath = parts.slice(0, index + 1).join('/');
      let childNode = currentNode.children?.find(child => child.name === part);

      if (!childNode) {
        childNode = {
          name: part,
          path: currentPath,
          type: isLastPart ? 'file' : 'folder',
          status,
          children: isLastPart ? undefined : [],
          file: isLastPart ? file : undefined,
        };
        currentNode.children?.push(childNode);
      }
      
      if (childNode.type === 'folder' && !isLastPart){
        currentNode = childNode;
      }
    });
  });

  const sortChildren = (node: TreeNode) => {
      if(node.children) {
          node.children.sort((a,b) => (a.type.localeCompare(b.type)) || a.name.localeCompare(b.name));
          node.children.forEach(sortChildren);
      }
  };
  sortChildren(root);

  return root;
};


const mergeTrees = (treeA: TreeNode, treeB: TreeNode): TreeNode => {
    const mergedRoot: TreeNode = { name: 'root', path: '', type: 'folder', status: 'unchanged', children: [] };
    const allPaths = new Set([...(treeA.children || []).map(c => c.path), ...(treeB.children || []).map(c => c.path)]);
    
    const findNode = (tree: TreeNode, path: string): TreeNode | undefined => {
        if (!tree.children) return undefined;
        let queue: TreeNode[] = [...tree.children];
        while (queue.length > 0) {
            const node = queue.shift()!;
            if (node.path === path) return node;
            if (node.children) {
                queue.push(...node.children);
            }
        }
        return undefined;
    }

    const recursiveAdd = (node: TreeNode, root: TreeNode) => {
      const parts = node.path.split('/');
      let current = root;
      for (let i=0; i<parts.length-1; i++) {
        const part = parts[i];
        const currentPath = parts.slice(0, i + 1).join('/');
        let found = current.children?.find(c => c.name === part);
        if(!found) {
          const newFolder: TreeNode = {
            name: part,
            path: currentPath,
            type: 'folder',
            status: 'unchanged',
            children: [],
          };
          current.children?.push(newFolder);
          current = newFolder;
        } else {
          current = found;
        }
      }
      const existingChild = current.children?.find(c => c.path === node.path);
      if (!existingChild) {
        current.children?.push(node);
      }
      current.children?.sort((a,b) => (a.type.localeCompare(b.type)) || a.name.localeCompare(b.name));
    };

    allPaths.forEach(path => {
        const nodeA = findNode(treeA, path);
        const nodeB = findNode(treeB, path);
        if (nodeA && !nodeB) {
            // Deleted
            const deletedNode: TreeNode = { ...nodeA, status: 'deleted' };
            recursiveAdd(deletedNode, mergedRoot);
        } else if (!nodeA && nodeB) {
            // Added
            const addedNode: TreeNode = { ...nodeB, status: 'added' };
            recursiveAdd(addedNode, mergedRoot);
        } else if (nodeA && nodeB) {
            // Potentially modified or unchanged
            if (nodeA.type === 'folder' && nodeB.type === 'folder') {
                // Folder exists in both, defer status until children are processed
                 const folderNode: TreeNode = { ...nodeA, status: 'unchanged', children: [] };
                 recursiveAdd(folderNode, mergedRoot);

            } else if (nodeA.type === 'file' && nodeB.type === 'file') {
                 recursiveAdd({ ...nodeA, status: 'modified', file: nodeA.file }, mergedRoot); // placeholder for async check
            }
        }
    });

    // Recursively merge children of folders present in both A and B
    mergedRoot.children?.forEach(child => {
        if(child.type === 'folder') {
            const nodeA = findNode(treeA, child.path);
            const nodeB = findNode(treeB, child.path);
            if (nodeA && nodeB) {
                const mergedChildren = mergeTrees(nodeA, nodeB);
                child.children = mergedChildren.children;
            }
        }
    });


    const sortChildren = (node: TreeNode) => {
        if(node.children) {
            node.children.sort((a,b) => (a.type.localeCompare(b.type)) || a.name.localeCompare(b.name));
            node.children.forEach(sortChildren);
        }
    };
    sortChildren(mergedRoot);

    return mergedRoot;
}


const TreeView = ({ nodes, onCopy, onCompareFile, side }: { nodes: TreeNode[], onCopy: (path: string, direction: 'left' | 'right') => void, onCompareFile: (path: string) => void, side: 'left' | 'right' }) => {
  if (!nodes || nodes.length === 0) {
    return <div className="p-2 text-muted-foreground text-sm">No files or folders.</div>;
  }

  const getStatusClasses = (status: FileStatus) => {
    switch (status) {
      case 'added': return 'bg-green-500/10';
      case 'deleted': return 'bg-red-500/10';
      case 'modified': return 'bg-blue-500/10';
      case 'unchanged': return 'bg-green-500/5';
      default: return '';
    }
  };
  
  const getIcon = (node: TreeNode, isOpen: boolean) => {
    if (node.type === 'folder') {
      return isOpen ? <FolderOpen className="h-5 w-5 text-yellow-500" /> : <FolderIcon className="h-5 w-5 text-yellow-500" />;
    }
    switch (node.status) {
      case 'added': return <FilePlus className="h-5 w-5 text-green-500" />;
      case 'deleted': return <FileMinus className="h-5 w-5 text-red-500" />;
      case 'modified': return <FileDiff className="h-5 w-5 text-blue-500" />;
      default: return <FileIcon className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const handleNodeClick = (e: React.MouseEvent, node: TreeNode) => {
    if (node.type === 'file') {
      e.preventDefault(); // prevent collapsible from toggling
      onCompareFile(node.path);
    }
  }

  return (
    <div className="space-y-1">
      {nodes.map(node => (
        <div key={node.path}>
          {node.type === 'folder' ? (
            <Collapsible>
              <div className={`flex items-center gap-2 p-1 rounded-md group ${getStatusClasses(node.status)}`}>
                <CollapsibleTrigger asChild>
                  {( {isOpen} ) => (
                    <button className="flex items-center gap-2 flex-1 text-left">
                        {getIcon(node, isOpen)}
                        <span className="truncate">{node.name}</span>
                    </button>
                  )}
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="pl-6 border-l border-dashed ml-2">
                <TreeView nodes={node.children || []} onCopy={onCopy} onCompareFile={onCompareFile} side={side} />
              </CollapsibleContent>
            </Collapsible>
          ) : (
            <div className={`flex items-center gap-2 p-1 rounded-md group ${getStatusClasses(node.status)} cursor-pointer`} onClick={(e) => handleNodeClick(e, node)}>
               {getIcon(node, false)}
                 <span className={`truncate ${node.status === 'deleted' ? 'line-through opacity-70' : ''}`}>{node.name}</span>
               <div className="flex-1"></div>
               <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                {((side === 'right' && (node.status === 'added' || node.status === 'modified'))) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onCopy(node.path, 'left');}} title="Copy to Left">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                 {((side === 'left' && node.status === 'deleted')) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onCopy(node.path, 'left');}} title="Copy to Left (Undelete)">
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                {((side === 'left' && (node.status === 'added' || node.status === 'modified'))) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onCopy(node.path, 'right');}} title="Copy to Right">
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
                 {((side === 'right' && node.status === 'deleted')) && (
                  <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onCopy(node.path, 'right');}} title="Copy to Right (Undelete)">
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
  const [diffData, setDiffData] = useState<{ fileAContent: string, fileBContent: string, fileNameA: string, fileNameB: string } | null>(null);
  const [isDiffOpen, setIsDiffOpen] = useState(false);


  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadFolders = async () => {
        try {
            const storedA = sessionStorage.getItem('folderComparisonA');
            if(storedA) {
                const parsedA: StorableFile[] = JSON.parse(storedA);
                const filesA = parsedA.map(storableToFile);
                setFolderA(filesA);
                if (filesA.length > 0) setFolderAName(sessionStorage.getItem('folderComparisonAName') || 'folder-a');
            } else {
                setFolderA([]);
                setFolderAName('folder-a');
            }
    
            const storedB = sessionStorage.getItem('folderComparisonB');
            if(storedB) {
                const parsedB: StorableFile[] = JSON.parse(storedB);
                const filesB = parsedB.map(storableToFile);
                setFolderB(filesB);
                if (filesB.length > 0) setFolderBName(sessionStorage.getItem('folderComparisonBName') || 'folder-b');
            } else {
                setFolderB([]);
                setFolderBName('folder-b');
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
            if (folderA.length > 0) {
              const storableA = await Promise.all(folderA.map(file => fileToStorable(new File([file], (file as any).webkitRelativePath || file.name, {type: file.type, lastModified: file.lastModified}))));
              sessionStorage.setItem('folderComparisonA', JSON.stringify(storableA));
              sessionStorage.setItem('folderComparisonAName', folderAName);
            } else {
                sessionStorage.removeItem('folderComparisonA');
                sessionStorage.removeItem('folderComparisonAName');
            }
            if (folderB.length > 0) {
              const storableB = await Promise.all(folderB.map(file => fileToStorable(new File([file], (file as any).webkitRelativePath || file.name, {type: file.type, lastModified: file.lastModified}))));
              sessionStorage.setItem('folderComparisonB', JSON.stringify(storableB));
              sessionStorage.setItem('folderComparisonBName', folderBName);
            } else {
                sessionStorage.removeItem('folderComparisonB');
                sessionStorage.removeItem('folderComparisonBName');
            }
        } catch (error) {
            console.error("Failed to save files to session storage:", error);
        }
    };
    saveFolders();

  }, [folderA, folderB, folderAName, folderBName]);

  const handleFileUpload = (
    setter: React.Dispatch<React.SetStateAction<File[]>>,
    nameSetter: React.Dispatch<React.SetStateAction<string>>
  ) => (e: ChangeEvent<HTMLInputElement>) => {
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
    if (filesA.length === 0 && filesB.length === 0) {
        setComparisonTree(null);
        return;
    }
    const treeA = buildFileTree(filesA, 'deleted');
    const treeB = buildFileTree(filesB, 'added');
    
    const fileMapA = new Map(filesA.map(f => [(f as any).webkitRelativePath || f.name, f]));
    const fileMapB = new Map(filesB.map(f => [(f as any).webkitRelativePath || f.name, f]));

    const mergedTree = mergeTrees(treeA, treeB);

    const updateStatuses = async (node: TreeNode) => {
        if (node.type === 'file' && fileMapA.has(node.path) && fileMapB.has(node.path)) {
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
                const inA = treeA.children?.some(c => c.path === node.path || node.path.startsWith(c.path + '/'));
                const inB = treeB.children?.some(c => c.path === node.path || node.path.startsWith(c.path + '/'));

                if(hasChanges) {
                    node.status = 'modified';
                } else if (inA && !inB) {
                    node.status = 'deleted';
                } else if (!inA && inB) {
                    node.status = 'added';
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
    if (direction === 'left') { // copy from B to A
        const fileToCopy = folderB.find(f => ((f as any).webkitRelativePath || f.name) === path);
        if (fileToCopy) {
            let newA = folderA.filter(f => ((f as any).webkitRelativePath || f.name) !== path);
            newA.push(fileToCopy);
            setFolderA(newA);
        } else { // It's a deletion from A's side, we need to remove it from B
             let newB = folderB.filter(f => ((f as any).webkitRelativePath || f.name) !== path);
             setFolderB(newB);
        }
    } else { // copy from A to B
        const fileToCopy = folderA.find(f => ((f as any).webkitRelativePath || f.name) === path);
        if(fileToCopy) {
            let newB = folderB.filter(f => ((f as any).webkitRelativePath || f.name) !== path);
            newB.push(fileToCopy);
            setFolderB(newB);
        } else { // It's a deletion from B's side, we need to remove it from A
            let newA = folderA.filter(f => ((f as any).webkitRelativePath || f.name) !== path);
            setFolderA(newA);
        }
    }
  }

  const handleCompareFileClick = async (path: string) => {
    const fileA = folderA.find(f => ((f as any).webkitRelativePath || f.name) === path) || null;
    const fileB = folderB.find(f => ((f as any).webkitRelativePath || f.name) === path) || null;
    if ((fileA && !isTextFile(fileA)) || (fileB && !isTextFile(fileB))) {
        alert("Cannot display a diff for binary files.");
        return;
    }

    try {
        const fileAContent = fileA ? await fileA.text() : '';
        const fileBContent = fileB ? await fileB.text() : '';
        const fileNameA = fileA ? fileA.name : 'File not found';
        const fileNameB = fileB ? fileB.name : 'File not found';

        setDiffData({ fileAContent, fileBContent, fileNameA, fileNameB });
        setIsDiffOpen(true);

    } catch (error) {
        console.error("Error reading file for diff:", error);
        alert("Could not read the file to display differences.");
    }
  };


  const handleClear = () => {
    setFolderA([]);
    setFolderB([]);
    setFolderAName('folder-a');
    setFolderBName('folder-b');
    setComparisonTree(null);
    if (fileInputARef.current) fileInputARef.current.value = '';
    if (fileInputBRef.current) fileInputBRef.current.value = '';
    sessionStorage.removeItem('folderComparisonA');
    sessionStorage.removeItem('folderComparisonB');
    sessionStorage.removeItem('folderComparisonAName');
    sessionStorage.removeItem('folderComparisonBName');
  };

  const filterTree = (node: TreeNode, currentFilter: 'all' | 'diff'): TreeNode | null => {
    if (currentFilter === 'all') return node;

    const isDifferent = node.status !== 'unchanged';

    if (node.type === 'folder') {
        if (!node.children) return isDifferent ? node : null;
        
        const filteredChildren = node.children.map(child => filterTree(child, currentFilter)).filter(Boolean) as TreeNode[];

        if (filteredChildren.length > 0) {
            // Return folder if it has different children, even if the folder itself is not marked as modified
            return { ...node, children: filteredChildren, status: node.status === 'unchanged' ? 'modified' : node.status };
        }
    }
    
    return isDifferent ? node : null;
  }
  
  const getVisibleNodes = (tree: TreeNode | null, side: 'left' | 'right') => {
    if (!tree) return [];
    
    const filteredRoot = filterTree(tree, filter);
    if (!filteredRoot) return [];

    const getSideNodes = (nodes: TreeNode[]): TreeNode[] => {
      return nodes.map(node => {
         if (side === 'left' && node.status === 'added') return null;
         if (side === 'right' && node.status === 'deleted') return null;
         
         if (node.children) {
            const newChildren = getSideNodes(node.children);
            return { ...node, children: newChildren };
         }
         return node;
      }).filter(Boolean) as TreeNode[];
    };
    
    return getSideNodes(filteredRoot.children || []);
  };


  const leftNodes = getVisibleNodes(comparisonTree, 'left');
  const rightNodes = getVisibleNodes(comparisonTree, 'right');

  return (
    <>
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
              onChange={handleFileUpload(setFolderA, setFolderAName)}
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
              onChange={handleFileUpload(setFolderB, setFolderBName)}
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
    <Dialog open={isDiffOpen} onOpenChange={setIsDiffOpen}>
        <DialogContent className="max-w-7xl h-[80vh]">
            <DialogHeader>
            <DialogTitle>File Difference</DialogTitle>
            </DialogHeader>
            <div className="h-full overflow-auto">
            {diffData && (
                <DiffViewer
                fileAContent={diffData.fileAContent}
                fileBContent={diffData.fileBContent}
                fileNameA={diffData.fileNameA}
                fileNameB={diffData.fileNameB}
                />
            )}
            </div>
        </DialogContent>
    </Dialog>
    </>
  );
}
