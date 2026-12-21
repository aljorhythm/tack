import dns from "node:dns/promises";
import net from "node:net";

// Addresses that aren't on the public internet: this machine, private networks, link-local (cloud
// metadata services), shared, reserved and multicast ranges. A tack's page is only fetched from a
// public address, so a tack can't make the server read its own network.
// An IPv4-mapped address (::ffff:127.0.0.1) is checked against the IPv4 ranges by BlockList itself.
const INTERNAL = new net.BlockList();
for (const [network, prefix] of [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3], // multicast and reserved, to 255.255.255.255
] as const) {
    INTERNAL.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
    ["::", 96], // unspecified, loopback and IPv4-compatible
    ["64:ff9b::", 96], // IPv4 translated (NAT64)
    ["100::", 64],
    ["2001:db8::", 32],
    ["2002::", 16], // 6to4, which carries an IPv4 address
    ["fc00::", 7], // unique local
    ["fe80::", 10], // link-local
    ["ff00::", 8], // multicast
] as const) {
    INTERNAL.addSubnet(network, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
    const family = net.isIP(address);
    if (family === 0) {
        return false;
    }
    return !INTERNAL.check(address, family === 4 ? "ipv4" : "ipv6");
}

// Every address a name resolves to, refusing a name with any that isn't public. Given to the HTTP
// client, so the check is on the address it then connects to (a name can't answer differently the
// second time).
export async function lookupPublic(
    hostname: string,
): Promise<{ address: string; family: 4 | 6 }[]> {
    const addresses = await dns.lookup(hostname, { all: true });
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
        throw new Error(`${hostname} is not a public address`);
    }
    return addresses.map(({ address, family }) => ({ address, family: family === 6 ? 6 : 4 }));
}
