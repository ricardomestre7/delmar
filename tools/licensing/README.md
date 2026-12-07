# MINHA REDE licensing foundation

Generate an Ed25519 key pair on a restricted issuer machine, outside this repository:
```sh
umask 077
openssl genpkey -algorithm ED25519 -out issuer.pem
openssl pkey -in issuer.pem -pubout -out public.pem
node tools/licensing/issue.mjs issuer.pem STORE_UUID store.example standalone
```
Never commit or distribute issuer.pem. The application Docker build context must exclude issuer tooling and private keys.

Configure MINHA_REDE_LICENSE, MINHA_REDE_PUBLIC_KEY (PEM), MINHA_REDE_INSTALLATION_ID and MINHA_REDE_DOMAIN in the target environment. Staff can inspect /api/license/status.

This foundation is diagnostic only: it does not yet enforce licensing or contact an activation server. A copied configuration can pass local verification. Before commercial distribution, implement central activation, per-instance identity, authenticated heartbeat, duplicate alerts, renewal preserving license identity, outage grace, and audited enforcement that preserves customer data access. Validate valid, expired, tampered, wrong-domain and wrong-installation cases. Keep existing Delmar operation unaffected until acceptance.
