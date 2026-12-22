// 깃허브 저장소에 글과 설정을 한 번의 커밋으로 올린다.
const API = 'https://api.github.com';
export const b64 = (s) => {
  const u = new TextEncoder().encode(s);
  let o = '';
  for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(o);
};
const un64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

export class Repo {
  constructor({ owner, repo, branch, token }) { Object.assign(this, { owner, repo, branch: branch || 'main', token }); }

  async call(path, o = {}) {
    let r;
    try {
      r = await fetch(`${API}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}${path}`, {
        method: o.method || 'GET', cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28',
          ...(o.body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: o.body && JSON.stringify(o.body),
      });
    } catch { throw new Error('깃허브에 닿지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
    if (r.ok) return r.status === 204 ? null : r.json();
    const e = new Error({
      401: '토큰이 맞지 않거나 기간이 끝났어요. 연결 설정에서 새 토큰을 넣어 주세요.',
      403: '이 토큰에는 글을 올릴 권한이 없어요. Contents 권한이 Read and write인지 확인해 주세요.',
      404: '저장소나 브랜치를 찾지 못했어요. 아이디, 저장소 이름, 토큰이 볼 수 있는 저장소를 확인해 주세요.',
      422: '방금 다른 곳에서 저장소가 바뀌었어요. 다시 한 번 눌러 주세요.',
    }[r.status] || `깃허브가 오류를 돌려줬어요 (${r.status}). 잠시 뒤에 다시 해 주세요.`);
    e.status = r.status;
    throw e;
  }

  check() { return this.call(`/git/ref/heads/${encodeURIComponent(this.branch)}`); }

  async read(path) {
    const at = `/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(this.branch)}`;
    const j = await this.call(at);
    if (j.content) return un64(j.content);
    // 1MB가 넘는 글은 내용이 비어서 오므로 원본 조각을 따로 읽는다
    return un64((await this.call(`/git/blobs/${j.sha}`)).content);
  }

  /* files: [{path, text} | {path, base64} | {path, remove:true}] */
  async commit(files, message) {
    const ref = await this.check(), head = ref.object.sha;
    const base = await this.call(`/git/commits/${head}`);
    const tree = [];
    for (const f of files) {
      if (f.remove) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await this.call('/git/blobs', { method: 'POST', body: { content: f.base64 ?? b64(f.text), encoding: 'base64' } });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await this.call('/git/trees', { method: 'POST', body: { base_tree: base.tree.sha, tree } });
    const c = await this.call('/git/commits', { method: 'POST', body: { message, tree: t.sha, parents: [head] } });
    await this.call(`/git/refs/heads/${encodeURIComponent(this.branch)}`, { method: 'PATCH', body: { sha: c.sha } });
    return c.sha;
  }
}
