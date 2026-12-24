import { cityCookieText, inCity, parseCity, siteCityLabel, unnamedCity } from "./city";

const city = { code: 3550308, name: "São Paulo", uf: "SP" };

describe("the city's cookie", () => {
  it("goes and comes back", () => {
    const text = cityCookieText(city, true);
    expect(text).toBe(
      "access_city=3550308.SP.S%C3%A3o%20Paulo; path=/; max-age=31536000; samesite=lax; secure",
    );
    expect(parseCity(text.split(";")[0]?.split("=")[1])).toEqual(city);
    // Next.js hands it to the server already decoded.
    expect(parseCity("3550308.SP.São Paulo")).toEqual(city);
  });

  it("is taken out for the whole country", () => {
    expect(cityCookieText(null, false)).toBe("access_city=; path=/; max-age=0; samesite=lax");
  });

  it.each([undefined, "", "São Paulo", "355030.SP.X", "3550308.sp.X", "3550308.SP.%E0%A4%A"])(
    "ignores %s",
    (value) => {
      expect(parseCity(value)).toBeNull();
    },
  );
});

it("names the city, or the country", () => {
  expect(siteCityLabel(city)).toBe("São Paulo, SP");
  expect(siteCityLabel(null)).toBe("Todo o Brasil");
  expect(siteCityLabel(unnamedCity(2611606))).toBe("cidade escolhida");
});

it("says where, with or without a name", () => {
  expect(inCity(city)).toBe("em São Paulo, SP");
  expect(inCity(unnamedCity(2611606))).toBe("nesta cidade");
  expect(inCity(null)).toBeNull();
});
