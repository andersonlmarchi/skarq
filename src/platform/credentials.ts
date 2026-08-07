export class PlatformCredentials {
  constructor(
    readonly baseUrl: string,
    private cid: string,
    private token: string,
  ) {}

  getCredentials(): { cid: string; token: string } {
    return {
      cid: this.cid,
      token: this.token,
    };
  }

  setCredentials(cid: string, token: string): void {
    this.cid = cid;
    this.token = token;
  }

  hasCredentials(): boolean {
    return this.cid.length > 0 && this.token.length > 0;
  }
}
