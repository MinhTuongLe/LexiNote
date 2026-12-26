import { describe, expect, it, vi } from 'vitest';
import { downloadTextFile, exportToCSV } from './export';

describe('export utils', () => {
  it('sanitizes null values and formula injection in exportToCSV and revokes object URL', async () => {
    let capturedBlob: Blob | null = null;
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
      capturedBlob = obj as Blob;
      return 'blob:mock-csv';
    });
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    exportToCSV(
      [{ Word: '=CMD()', Meaning: null, Note: undefined }],
      'test_export'
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv');
    expect(capturedBlob).not.toBeNull();
    const text = await capturedBlob!.text();
    expect(text).toContain('"\'=CMD()",');
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');

    clickSpy.mockRestore();
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });

  it('uses .json extension when downloadTextFile mimeType is application/json', () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-json');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    let downloadAttr = '';
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadAttr = this.download;
    });

    downloadTextFile('[]', 'words_dump', 'application/json;charset=utf-8;');

    expect(downloadAttr.endsWith('.json')).toBe(true);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-json');

    clickSpy.mockRestore();
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });
});
