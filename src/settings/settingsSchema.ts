export type SettingFieldType = 'string' | 'number' | 'boolean' | 'enum';

export type SettingsSectionId =
  | 'general'
  | 'terminal'
  | 'connection'
  | 'machines'
  | 'terminalMenu'
  | 'spaceMenu';

export interface SettingField {
  key: string;
  label: string;
  description: string;
  type: SettingFieldType;
  default: string | number | boolean;
  enum?: string[];
  enumLabels?: Record<string, string>;
  minimum?: number;
  maximum?: number;
  placeholder?: string;
}

export interface SettingSection {
  id: SettingsSectionId;
  title: string;
  description?: string;
  fields: SettingField[];
}

export function getSettingSections(): SettingSection[] {
  return [
    {
      id: 'general',
      title: 'General',
      description: 'Agent session notifications.',
      fields: [
        {
          key: 'language',
          label: 'Language',
          description:
            'Extension UI language. `auto` follows the VS Code display language; `en`, `zh-cn` and `ja` override it.',
          type: 'enum',
          default: 'auto',
          enum: ['auto', 'en', 'zh-cn', 'ja'],
          enumLabels: {
            auto: 'Auto (Follow VS Code)',
            en: 'English',
            'zh-cn': '简体中文',
            ja: '日本語',
          },
        },
        {
          key: 'notifications',
          label: 'Session Notifications',
          description: 'Notification level for Herdr agent session state transitions.',
          type: 'enum',
          default: 'all',
          enum: ['all', 'attentionOnly', 'off'],
          enumLabels: {
            all: 'All (Attention & Finished)',
            attentionOnly: 'Attention Only (Blocked / Error)',
            off: 'Off',
          },
        },
      ],
    },
    {
      id: 'terminal',
      title: 'Terminal',
      description: 'Default terminal host mode and scrollback history.',
      fields: [
        {
          key: 'terminalMode',
          label: 'Default Terminal Mode',
          description: 'Default terminal host mode when opening a Herdr terminal.',
          type: 'enum',
          default: 'native',
          enum: ['native', 'webview'],
          enumLabels: {
            native: 'Mode A: VS Code Native Pseudoterminal',
            webview: 'Mode B: Embedded XTerm Webview',
          },
        },
        {
          key: 'terminalLocation',
          label: 'Terminal Location',
          description: 'Where Herdr terminals open when the caller does not specify a location.',
          type: 'enum',
          default: 'editorBeside',
          enum: ['panel', 'editorBeside'],
          enumLabels: {
            panel: 'Panel: Bottom Terminal Panel',
            editorBeside: 'Editor Beside: Beside the Active Editor',
          },
        },
        {
          key: 'historyLines',
          label: 'Scrollback History Lines',
          description:
            'Number of scrollback history lines requested when attaching to a Herdr terminal (0–50000).',
          type: 'number',
          default: 1000,
          minimum: 0,
          maximum: 50000,
        },
      ],
    },
    {
      id: 'connection',
      title: 'Connection',
      description: 'Local herdr-core (hc) daemon and Unix socket settings.',
      fields: [
        {
          key: 'socketPath',
          label: 'Custom Socket Path',
          description:
            'Custom path to herdr-core (hc) Unix socket. Leave empty to use HC_SOCKET or the default socket path.',
          type: 'string',
          default: '',
          placeholder: '~/.local/state/herdr-core/default/default.sock',
        },
        {
          key: 'autoStartDaemon',
          label: 'Auto-Start Daemon',
          description:
            'Automatically start the local hc daemon if hc is installed and the default socket is not running.',
          type: 'boolean',
          default: true,
        },
      ],
    },
  ];
}

export function findSettingField(key: string): SettingField | undefined {
  for (const section of getSettingSections()) {
    const field = section.fields.find((entry) => entry.key === key);
    if (field) {
      return field;
    }
  }
  return undefined;
}

export function getAllSettingKeys(): string[] {
  return getSettingSections().flatMap((section) => section.fields.map((field) => field.key));
}
