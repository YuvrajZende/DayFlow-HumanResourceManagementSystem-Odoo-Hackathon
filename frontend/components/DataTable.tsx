
import React from 'react';
import { Columns, Plus, MoreVertical, GripVertical, CheckCircle2, Sun } from 'lucide-react';
import { TableRow } from '../types';

const MOCK_DATA: TableRow[] = [
  { id: '1', header: 'Cover page', sectionType: 'Cover page', status: 'In Process', target: 18, limit: 5, reviewer: 'Eddie Lake' },
  { id: '2', header: 'Table of contents', sectionType: 'Table of contents', status: 'Done', target: 29, limit: 24, reviewer: 'Eddie Lake' },
  { id: '3', header: 'Executive summary', sectionType: 'Narrative', status: 'Done', target: 10, limit: 13, reviewer: 'Eddie Lake' },
  { id: '4', header: 'Technical approach', sectionType: 'Narrative', status: 'Done', target: 27, limit: 23, reviewer: 'Jamik Tashpulatov' },
  { id: '5', header: 'Design', sectionType: 'Narrative', status: 'In Process', target: 2, limit: 16, reviewer: 'Jamik Tashpulatov' },
  { id: '6', header: 'Capabilities', sectionType: 'Narrative', status: 'In Process', target: 20, limit: 8, reviewer: 'Jamik Tashpulatov' },
  { id: '7', header: 'Integration with existing systems', sectionType: 'Narrative', status: 'In Process', target: 19, limit: 21, reviewer: 'Jamik Tashpulatov' },
  { id: '8', header: 'Innovation and Advantages', sectionType: 'Narrative', status: 'Done', target: 25, limit: 26, reviewer: '' },
  { id: '9', header: 'Overview of EMR\'s Innovative Solutions', sectionType: 'Technical content', status: 'Done', target: 7, limit: 23, reviewer: '' },
  { id: '10', header: 'Advanced Algorithms and Machine Learning', sectionType: 'Narrative', status: 'Done', target: 30, limit: 28, reviewer: '' },
];

const DataTable: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-6">
          <button className="bg-neutral-800 text-white px-4 py-1.5 rounded-lg text-sm font-semibold border border-neutral-700 shadow-lg">Outline</button>
          <button className="text-neutral-500 hover:text-white text-sm font-semibold flex items-center gap-1">Past Performance <span className="bg-neutral-800 px-1.5 rounded text-[10px]">3</span></button>
          <button className="text-neutral-500 hover:text-white text-sm font-semibold flex items-center gap-1">Key Personnel <span className="bg-neutral-800 px-1.5 rounded text-[10px]">2</span></button>
          <button className="text-neutral-500 hover:text-white text-sm font-semibold">Focus Documents</button>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 bg-black border border-neutral-800 text-neutral-300 px-3 py-1.5 rounded-lg text-sm hover:border-neutral-700">
            <Columns size={16} />
            Customize Columns
          </button>
          <button className="flex items-center gap-2 bg-neutral-200 text-black px-4 py-1.5 rounded-lg text-sm font-bold">
            <Plus size={16} />
            Add Section
          </button>
        </div>
      </div>

      <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-900 text-neutral-500 text-xs font-semibold">
              <th className="px-6 py-4 w-12"><input type="checkbox" className="rounded border-neutral-800 bg-neutral-900" /></th>
              <th className="px-4 py-4 uppercase tracking-wider">Header</th>
              <th className="px-4 py-4 uppercase tracking-wider text-right">Section Type</th>
              <th className="px-4 py-4 uppercase tracking-wider text-right">Status</th>
              <th className="px-4 py-4 uppercase tracking-wider text-right">Target</th>
              <th className="px-4 py-4 uppercase tracking-wider text-right">Limit</th>
              <th className="px-4 py-4 uppercase tracking-wider text-right">Reviewer</th>
              <th className="px-4 py-4 w-12"></th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {MOCK_DATA.map((row) => (
              <tr key={row.id} className="border-b border-neutral-900/50 hover:bg-neutral-900/20 transition-colors group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <GripVertical size={14} className="text-neutral-700 group-hover:text-neutral-500 cursor-grab" />
                    <input type="checkbox" className="rounded border-neutral-800 bg-neutral-900" />
                  </div>
                </td>
                <td className="px-4 py-4 font-bold text-white">{row.header}</td>
                <td className="px-4 py-4 text-right">
                  <span className="bg-neutral-900/50 border border-neutral-800 px-3 py-1 rounded-full text-[11px] text-neutral-400">
                    {row.sectionType}
                  </span>
                </td>
                <td className="px-4 py-4 text-right">
                  <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] ${
                    row.status === 'Done' ? 'bg-emerald-900/20 text-emerald-400 border border-emerald-900/50' : 'bg-neutral-800/30 text-neutral-400 border border-neutral-800'
                  }`}>
                    {row.status === 'Done' ? <CheckCircle2 size={12} /> : <Sun size={12} />}
                    {row.status}
                  </div>
                </td>
                <td className="px-4 py-4 text-right font-medium">{row.target}</td>
                <td className="px-4 py-4 text-right font-medium">{row.limit}</td>
                <td className="px-4 py-4 text-right">
                  {row.reviewer ? (
                    <span className="text-white font-medium">{row.reviewer}</span>
                  ) : (
                    <button className="text-neutral-500 hover:text-neutral-300 text-xs flex items-center gap-1 ml-auto">
                      Assign reviewer <Plus size={12} />
                    </button>
                  )}
                </td>
                <td className="px-4 py-4">
                  <button className="text-neutral-700 hover:text-white transition-colors">
                    <MoreVertical size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between items-center text-xs text-neutral-500 font-medium px-4">
        <div>0 of 68 row(s) selected</div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            Rows per page
            <select className="bg-neutral-900 border border-neutral-800 rounded px-2 py-1 outline-none">
              <option>10</option>
              <option>25</option>
              <option>50</option>
            </select>
          </div>
          <div>Page 1 of 7</div>
          <div className="flex items-center gap-2">
            <button className="px-2 py-1 rounded hover:bg-neutral-900 border border-neutral-800">&lt;</button>
            <button className="px-2 py-1 rounded hover:bg-neutral-900 border border-neutral-800">&gt;</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataTable;
