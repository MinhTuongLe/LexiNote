import React from 'react';
import { Skeleton } from '../Skeleton';
import { TableRow, TableCell } from '../table';

export interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

export const UserTableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 5 }) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={i} className="hover:bg-transparent border-b border-border/60">
          {/* Checkbox */}
          <TableCell className="w-10 px-4 py-3.5">
            <Skeleton className="w-4 h-4 rounded-sm" />
          </TableCell>

          {/* User Profile */}
          <TableCell className="px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          </TableCell>

          {/* Role */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-5 w-16 rounded-full" />
          </TableCell>

          {/* Status */}
          <TableCell className="px-4 py-3.5 text-center">
            <Skeleton className="h-5 w-20 rounded-full mx-auto" />
          </TableCell>

          {/* Word Count */}
          <TableCell className="px-4 py-3.5 text-center">
            <Skeleton className="h-4 w-10 mx-auto" />
          </TableCell>

          {/* Joined Date */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-4 w-24" />
          </TableCell>

          {/* Actions */}
          <TableCell className="px-6 py-3.5 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <Skeleton className="h-7 w-7 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
};

export const AuditTableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 5, columns = 6 }) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={i} className="hover:bg-transparent border-b border-border/60">
          {columns === 4 ? (
            <>
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-4 w-12" />
              </TableCell>
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-4 w-24" />
              </TableCell>
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-4 w-32" />
              </TableCell>
              <TableCell className="px-6 py-3.5 text-right">
                <Skeleton className="h-7 w-24 rounded-md ml-auto" />
              </TableCell>
            </>
          ) : (
            <>
              {/* Log ID */}
              <TableCell className="px-6 py-3.5 whitespace-nowrap">
                <Skeleton className="h-4 w-12" />
              </TableCell>

              {/* Action */}
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-5 w-28 rounded-md" />
              </TableCell>

              {/* Actor */}
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-4 w-36" />
              </TableCell>

              {/* Target */}
              <TableCell className="px-6 py-3.5">
                <Skeleton className="h-4 w-24" />
              </TableCell>

              {/* Timestamp */}
              <TableCell className="px-6 py-3.5 font-mono">
                <Skeleton className="h-4 w-32" />
              </TableCell>

              {/* Details Button */}
              <TableCell className="px-6 py-3.5 text-right">
                <Skeleton className="h-7 w-16 rounded-md ml-auto" />
              </TableCell>
            </>
          )}
        </TableRow>
      ))}
    </>
  );
};

export const TrashTableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 5 }) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={i} className="hover:bg-transparent border-b border-border/60">
          {/* Checkbox */}
          <TableCell className="w-10 px-4 py-3.5">
            <Skeleton className="w-4 h-4 rounded-sm" />
          </TableCell>

          {/* Archive ID */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-4 w-12" />
          </TableCell>

          {/* Original Model */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-5 w-16 rounded-full" />
          </TableCell>

          {/* Identifier */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-4 w-44" />
          </TableCell>

          {/* Deleted Timestamp */}
          <TableCell className="px-4 py-3.5">
            <Skeleton className="h-4 w-32" />
          </TableCell>

          {/* Actions */}
          <TableCell className="px-6 py-3.5 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-7 rounded-md" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
};
