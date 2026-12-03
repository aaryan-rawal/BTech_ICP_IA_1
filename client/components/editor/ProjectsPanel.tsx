'use client';

import React, { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Eye, EyeOff, Plus, Trash2, Star, ChevronDown, ChevronUp } from 'lucide-react';
import type { PortfolioData, Project } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface ProjectsPanelProps {
  portfolio: PortfolioData;
  onChange: (updater: (prev: PortfolioData) => PortfolioData) => void;
}

function getProjectKey(project: Project, index: number): string {
  return project.repoId !== null && project.repoId !== undefined
    ? `repo-${project.repoId}`
    : `custom-${index}-${project.title}`;
}

interface SortableProjectCardProps {
  id: string;
  project: Project;
  index: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onUpdate: (patch: Partial<Project>) => void;
  onRemoveCustom: () => void;
}

function SortableProjectCard({
  id,
  project,
  expanded,
  onToggleExpand,
  onUpdate,
  onRemoveCustom,
}: SortableProjectCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-lg border border-slate-800 bg-[#0B0D12] p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            aria-label={`Reorder ${project.title}`}
            className="cursor-grab text-slate-500 hover:text-slate-300 p-1 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] rounded"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-200 truncate">{project.title}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              {project.featured && <Badge variant="success">Featured</Badge>}
              {project.repoId === null && <Badge variant="neutral">Custom</Badge>}
              {project.description?.isEdited && <Badge variant="neutral">Edited</Badge>}
              {project.missing && <Badge variant="danger">Missing on GitHub</Badge>}
              {project.lowConfidence && <Badge variant="warning">Low confidence</Badge>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-xs text-slate-400 inline-flex items-center gap-1 mr-1">
            <Star className="h-3 w-3 text-amber-400" />
            {project.stars}
          </span>
          <button
            type="button"
            onClick={() => onUpdate({ visible: !project.visible })}
            aria-label={project.visible ? `Hide ${project.title}` : `Show ${project.title}`}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {project.visible ? <Eye className="h-4 w-4 text-[#A3E635]" /> : <EyeOff className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? 'Collapse project details' : 'Expand project details'}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 border-t border-slate-800 pt-3">
          <div className="space-y-1">
            <label className="block text-xs text-slate-400">Title</label>
            <Input
              value={project.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-slate-400">Description</label>
            <textarea
              rows={3}
              value={project.description?.value || ''}
              onChange={(e) =>
                onUpdate({
                  description: { value: e.target.value, isEdited: true },
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-[#151922] px-3 py-2 text-xs text-[#E6E8EE] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block text-xs text-slate-400">Tags (comma separated)</label>
              <Input
                value={(project.tags || []).join(', ')}
                onChange={(e) =>
                  onUpdate({
                    tags: e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .slice(0, 10),
                  })
                }
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400">Live Demo URL</label>
              <Input
                value={project.liveUrl || ''}
                placeholder="https://..."
                onChange={(e) => onUpdate({ liveUrl: e.target.value })}
              />
            </div>
          </div>

          {project.repoId === null && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={onRemoveCustom}
                className="gap-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove custom project
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ProjectsPanel({ portfolio, onChange }: ProjectsPanelProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const sortedProjects = [...portfolio.projects].sort((a, b) => a.order - b.order);
  const itemKeys = sortedProjects.map((p, idx) => getProjectKey(p, idx));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = itemKeys.indexOf(String(active.id));
    const newIndex = itemKeys.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(sortedProjects, oldIndex, newIndex).map((proj, idx) => ({
      ...proj,
      order: idx,
    }));

    onChange((prev) => ({ ...prev, projects: reordered }));
  };

  const handleAddCustomProject = () => {
    const title = newTitle.trim();
    if (!title) return;

    const customProject: Project = {
      repoId: null,
      title,
      description: { value: 'Custom project added manually.', isEdited: true },
      tags: ['custom'],
      liveUrl: '',
      repoUrl: '',
      stars: 0,
      language: '',
      featured: false,
      visible: true,
      order: sortedProjects.length,
      score: 0,
    };

    onChange((prev) => ({
      ...prev,
      projects: [...sortedProjects, customProject],
    }));
    setNewTitle('');
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add custom project title..."
          aria-label="New custom project title"
        />
        <Button type="button" size="sm" onClick={handleAddCustomProject} className="gap-1 shrink-0">
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={itemKeys} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {sortedProjects.map((project, idx) => {
              const key = itemKeys[idx];
              return (
                <SortableProjectCard
                  key={key}
                  id={key}
                  project={project}
                  index={idx}
                  expanded={expandedKey === key}
                  onToggleExpand={() => setExpandedKey(expandedKey === key ? null : key)}
                  onUpdate={(patch) => {
                    onChange((prev) => {
                      const next = [...prev.projects].sort((a, b) => a.order - b.order);
                      next[idx] = { ...next[idx], ...patch };
                      return { ...prev, projects: next };
                    });
                  }}
                  onRemoveCustom={() => {
                    onChange((prev) => {
                      const next = [...prev.projects]
                        .sort((a, b) => a.order - b.order)
                        .filter((_, i) => i !== idx)
                        .map((p, i) => ({ ...p, order: i }));
                      return { ...prev, projects: next };
                    });
                  }}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
