import { GitMerge } from 'lucide-react';
import type { FC } from 'react';

const Header: FC = () => {
  return (
    <header className="flex items-center justify-center py-6 px-4 md:px-6 border-b border-border">
      <div className="flex items-center gap-3">
        <GitMerge className="h-8 w-8 text-primary" />
        <h1 className="text-2xl font-bold tracking-tighter sm:text-3xl font-headline">
          DeltaMerge Pro
        </h1>
      </div>
    </header>
  );
};

export default Header;
