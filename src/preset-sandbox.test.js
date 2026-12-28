import preset, { resolveModule } from './preset';
import FormInfo from './formInfo';

jest.mock('./PureGlobal', () => ({ __esModule: true, default: () => null }));
jest.mock('./formInfo', () => ({ __esModule: true, default: {} }));

describe('preset externalModules', () => {
  afterEach(() => {
    preset({ externalModules: [], sandboxMode: false });
  });

  test('resolves listed builtin modules through loadModule', async () => {
    const hostFormInfo = {};
    preset({ loadModule: async () => ({ default: hostFormInfo }) });
    expect(await resolveModule('components-core:FormInfo')).toBe(FormInfo);
    preset({ externalModules: ['components-core:FormInfo'] });
    expect(await resolveModule('components-core:FormInfo')).toBe(hostFormInfo);
    preset({ sandboxMode: true });
    expect(await resolveModule('components-core:FormInfo')).toBe(FormInfo);
  });
});
