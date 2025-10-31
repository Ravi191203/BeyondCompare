import Header from '@/components/header';
import FolderComparison from '@/components/folder-comparison';
import TextComparison from '@/components/text-comparison';
import MergeEditor from '@/components/merge-editor';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Folder, FileText, GitMerge } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />
      <main className="flex-1 p-4 md:p-8">
        <Tabs defaultValue="folder-comparison" className="w-full">
          <TabsList className="grid w-full grid-cols-3 max-w-3xl mx-auto">
            <TabsTrigger value="folder-comparison">
              <Folder className="mr-2 h-4 w-4" />
              Folder Comparison
            </TabsTrigger>
            <TabsTrigger value="text-comparison">
              <FileText className="mr-2 h-4 w-4" />
              Text Comparison
            </TabsTrigger>
            <TabsTrigger value="merge-editor">
              <GitMerge className="mr-2 h-4 w-4" />
              Merge Editor
            </TabsTrigger>
          </TabsList>
          <TabsContent value="folder-comparison" className="mt-6">
            <FolderComparison />
          </TabsContent>
          <TabsContent value="text-comparison" className="mt-6">
            <TextComparison />
          </TabsContent>
          <TabsContent value="merge-editor" className="mt-6">
            <MergeEditor />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
