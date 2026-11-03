import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
const source = readFileSync(
  new URL("../src/utils/offerApi.js", import.meta.url),
  "utf8",
)
  .replace(/^import .*;\n/gm, "")
  .replace(/^export /gm, "");
function service(request) {
  return new Function(
    "apiRequest",
    "OFFERS_API",
    "OFFER_DETAIL_API",
    "resolveMediaUrl",
    "downloadDocument",
    source + "\nreturn {getOffers,getOfferById};",
  )(
    request,
    "https://api.example/offers",
    (id) => `https://api.example/offers/${id}`,
    (value) => value,
    async (value) => value,
  );
}
test("mobile reads real offer contract and hides archived offers", async () => {
  const api = service(async (url, method, body, authenticated, options) => {
    assert.equal(authenticated, true);
    assert.equal(options.rawResponse, true);
    return {
      success: true,
      offers: [
        { _id: "active", isActive: true },
        { _id: "legacy" },
        { _id: "archived", isActive: false },
      ],
    };
  });
  assert.deepEqual(
    (await api.getOffers()).map((item) => item._id),
    ["active", "legacy"],
  );
});
test("malformed offer payload throws instead of claiming there are no offers", async () => {
  await assert.rejects(
    service(async () => ({ success: true, unexpected: [] })).getOffers(),
    /invalid offer list/,
  );
  assert.deepEqual(
    await service(async () => ({ success: true, offers: [] })).getOffers(),
    [],
  );
});
test("unauthorized errors are not retried as anonymous requests", async () => {
  let calls = 0;
  const error = Object.assign(new Error("Unauthorized"), {
    response: { status: 401 },
  });
  const api = service(async () => {
    calls++;
    throw error;
  });
  await assert.rejects(api.getOffers(), /Unauthorized/);
  assert.equal(calls, 1);
});
test("offer detail unwraps the actual backend response", async () => {
  const offer = { _id: "one", title: "Saved offer" };
  assert.deepEqual(
    await service(async () => ({ success: true, offer })).getOfferById("one"),
    offer,
  );
});
