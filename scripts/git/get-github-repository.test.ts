const mockExecFileSync: jest.MockedFunction<
  typeof import('node:child_process').execFileSync
> = jest.fn();

jest.mock('node:child_process', () => ({
  execFileSync: mockExecFileSync,
}));

describe('get-github-repository.ts', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.restoreAllMocks();
    mockExecFileSync.mockReset();
  });

  it('prints the repository from the origin remote', async () => {
    mockExecFileSync.mockReturnValue('git@github.com:ustaxcourt/ef-cms.git');
    const stdoutWrite = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);

    await jest.isolateModulesAsync(async () => {
      await import('./get-github-repository');
    });

    expect(mockExecFileSync).toHaveBeenCalledWith(
      'git',
      ['remote', 'get-url', 'origin'],
      { encoding: 'utf8' },
    );
    expect(stdoutWrite).toHaveBeenCalledWith('ustaxcourt/ef-cms\n');
  });

  it('propagates an error for an unsupported origin remote', async () => {
    mockExecFileSync.mockReturnValue(
      'https://gitlab.com/ustaxcourt/ef-cms.git',
    );

    await expect(
      jest.isolateModulesAsync(async () => {
        await import('./get-github-repository');
      }),
    ).rejects.toThrow(
      'Unsupported GitHub origin remote URL: https://gitlab.com/ustaxcourt/ef-cms.git',
    );
  });
});
