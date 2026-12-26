// App version; play-feedback policy is explicit on new runs. Base contracts remain 0.14.0.
export const APP_VERSION='0.90.9';
export const versionLabel = version => version === '0.90.9' ? '0.9.9 베타' : version === '0.90.8' ? '0.9.8 베타' : version === '0.90.7' ? '0.9.7 베타' : version === '0.90.6' ? '0.9.6 베타' : version === '0.90.5' ? '0.9.5 베타' : version === '0.90.4' ? '0.9.4 베타' : version === '0.90.3' ? '0.9.3 베타' : version === '0.90.2' ? '0.9.2 베타' : version === '0.90.1' ? '0.9.1 베타' : version === '0.90.0' ? '0.9 베타' : 'v'+version;
