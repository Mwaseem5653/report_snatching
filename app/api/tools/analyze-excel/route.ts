import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import JSZip from "jszip";
import { Readable } from "stream";
import { checkAndDeductTokens, checkAndDeductEyeconTokens } from "@/lib/tokenHelper";
import { deleteFileFromStorageServer } from "@/lib/storageAdmin";
import { logToolUsage } from "@/lib/usageLogger";
import { and } from "firebase/firestore";

const SECRET = process.env.SESSION_JWT_SECRET!;

// --- Helper: Fetch SIM Info (New Backend) ---
async function fetchSimInfo(phoneNumber: string) {
    const API_URL = "https://simsdatabases.com/apis/simsNumber.php";
    const CHECK_URL = "https://simsdatabases.com/apis/number_check.php";
    const APP_KEY = process.env.SIMINFO;

    if (!APP_KEY) {
        return null;
    }
    
    if (!phoneNumber) return null;
    // Clean number: remove leading 0 if present
    const cleanNumber = String(phoneNumber).replace(/^0+/, "");

    const fetchFromApi = async (url: string, num: string) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

        try {
            const res = await fetch(url, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'User-Agent': 'Dart/3.1 (dart:io)',
                    'Accept': 'application/json',
                },
                body: new URLSearchParams({
                    'number': num,
                    'appkey': APP_KEY
                })
            });
            clearTimeout(timeoutId);
            if (!res.ok) return null;
            const text = await res.text();
            return JSON.parse(text);
        } catch (e) {
            clearTimeout(timeoutId);
            return null;
        }
    };

    const fetchFromNadra = async (num: string) => {
        const fullNum = num.startsWith('0') ? num : '0' + num;
        const NADRA_KEY = process.env.NADRA_API_KEY;
        
        if (!NADRA_KEY) {
            return null;
        }
        
        try {
            const url = `https://api.nadra.xyz/sim_api.php?search_term=${fullNum}&api_key=${NADRA_KEY}`;
            const res = await fetch(url);
            
            if (!res.ok) {
                return null;
            }
            
            const text = await res.text();
            
            try {
                return JSON.parse(text);
            } catch (e) {
                return null;
            }
        } catch (e: any) {
            return null;
        }
    };

    try {
        // --- PRIMARY API (simsdatabases.com) ---
        let data = await fetchFromApi(CHECK_URL, cleanNumber);

        // --- NADRA FALLBACK ---
        if (!data || data.error || (typeof data === 'object' && Object.keys(data).length === 0)) {
            data = await fetchFromNadra(phoneNumber);

            if (data && data.status === "success" && Array.isArray(data.data) && data.data.length > 0) {
                const first = data.data[0];
                
                const numbers = new Set<string>();
                const names = new Set<string>();
                const addresses = new Set<string>();
                
                data.data.forEach((item: any) => {
                    if (item.number) numbers.add(String(item.number));
                    if (item.name) names.add(String(item.name));
                    if (item.address) addresses.add(String(item.address));
                });

                return {
                    name: first.name || "N/A",
                    cnic: first.cnic || "N/A",
                    address: first.address || "N/A",
                    all_numbers: Array.from(numbers).join(" | "),
                    all_names: Array.from(names).join(" | "),
                    all_addresses: Array.from(addresses).join(" | ")
                };
            }
        }

        if (data && !data.error) {
            // Collect all numbers, names, and addresses from the response
            const numbers = new Set<string>();
            const names = new Set<string>();
            const addresses = new Set<string>();

            Object.keys(data).forEach(key => {
                if (!isNaN(parseInt(key))) {
                    const item = data[key];
                    if (item.number || item.Number) numbers.add(String(item.number || item.Number));
                    if (item.name || item.Name || item.NAME) names.add(String(item.name || item.Name || item.NAME));
                    if (item.address || item.Address || item.ADDRESS) addresses.add(String(item.address || item.Address || item.ADDRESS));
                }
            });
            
            const allNumbersStr = Array.from(numbers).join(" | ");
            const allNamesStr = Array.from(names).join(" | ");
            const allAddressesStr = Array.from(addresses).join(" | ");

            // Check for indexed structure ("0", "1", "2"...)
            const firstIndex = Object.keys(data).find(key => !isNaN(parseInt(key)));
            if (firstIndex) {
                const item = data[firstIndex];
                return {
                    name: item.name || item.Name || item.NAME || "N/A",
                    cnic: item.cnic || item.Cnic || item.CNIC || "N/A",
                    address: item.address || item.Address || item.ADDRESS || "N/A",
                    all_numbers: allNumbersStr,
                    all_names: allNamesStr,
                    all_addresses: allAddressesStr
                };
            }

            // Fallback for flat structure
            if (data.name || data.Name || data.NAME) {
                return {
                    name: data.name || data.Name || data.NAME || "N/A",
                    cnic: data.cnic || data.Cnic || data.CNIC || "N/A",
                    address: data.address || data.Address || data.ADDRESS || "N/A",
                    all_numbers: data.number || data.Number || "N/A",
                    all_names: data.name || data.Name || data.NAME || "N/A",
                    all_addresses: data.address || data.Address || data.ADDRESS || "N/A"
                };
            }
        }
        return null;
    } catch (e) { 
        return null; 
    }
}

// --- Helper: Fetch Eyecon Info ---
async function fetchEyeconInfo(number: string, code = "92") {
    const rapidApiKey = process.env.RAPID_API_KEY;
    if (!rapidApiKey) return null;
    
    const cleanNumber = number.replace(/^0+/, "");
    const fullUrl = `https://eyecon.p.rapidapi.com/api/v1/search?code=${code}&number=${cleanNumber}`;
    
    try {
        const res = await fetch(fullUrl, {
            method: 'GET',
            headers: { 
                "x-rapidapi-key": rapidApiKey, 
                "x-rapidapi-host": "eyecon3.p.rapidapi.com",
                "User-Agent": "Mozilla/5.0",
                "Accept": "application/json"
            }
        });
        
        if (!res.ok) return null;
        const data = await res.json();

        // 1. Extract Names (Exhaustive & Robust)
        const names = new Set<string>();
        let facebook = "";
        let photo = "";

        const processItem = (item: any) => {
            if (!item) return;
            // Handle cases where item might be the root or the data object
            const target = item.data && !item.fullName ? item.data : item;
            
            if (target.fullName) names.add(target.fullName);
            if (target.name) names.add(target.name);
            if (target.displayName) names.add(target.displayName);

            if (Array.isArray(target.otherNames)) {
                target.otherNames.forEach((o: any) => {
                    const n = typeof o === 'string' ? o : (o.name || o.fullName || o);
                    if (n && typeof n === 'string') names.add(n);
                });
            }
            if (!photo && target.photo) photo = target.photo;
            if (!photo && target.b64) photo = target.b64;
            if (!facebook && target.facebookID?.url) facebook = target.facebookID.url;
        };

        if (Array.isArray(data)) {
            data.forEach(processItem);
        } else {
            processItem(data);
            // If the root didn't have names but data object does
            if (data.data && names.size === 0) {
                if (Array.isArray(data.data)) data.data.forEach(processItem);
                else processItem(data.data);
            }
        }

        if (names.size === 0) return null;
        const finalName = Array.from(names).join(" | ");

        // 2. Extract Image URL (Priority Logic)
        let image_url = photo;

        const getImagesUrl = (d: any) => {
            const target = d.data || d;
            if (target && Array.isArray(target.images)) {
                for (const imgEntry of target.images) {
                    if (imgEntry && imgEntry.pictures && typeof imgEntry.pictures === 'object') {
                        const pics = imgEntry.pictures;
                        return pics["200"] || pics["600"] || Object.values(pics)[0] || "";
                    }
                }
            }
            return "";
        };

        if (!image_url || !String(image_url).startsWith("http")) {
            image_url = getImagesUrl(data) || getImagesUrl(data.data) || image_url;
        }

        // Fallback to Base64
        if (!image_url || !String(image_url).startsWith("http")) {
            const rawB64 = data.b64 || (data.data && data.data.b64);
            if (rawB64) {
                image_url = String(rawB64).startsWith("data:image") ? rawB64 : `data:image/jpeg;base64,${rawB64}`;
            }
        }

        if (image_url) {
            const lowerUrl = String(image_url).toLowerCase();
            if (lowerUrl.startsWith("data:image/gif") || lowerUrl.includes("r0lgodlh")) {
                image_url = "";
            }
        }

        return {
            name: finalName,
            image: image_url,
            facebook: facebook
        };
    } catch (e: any) { 
        return null; 
    }
}

// --- Helper: Normalize Number ---
function normalizeNumber(num: any): string | null {
    if (num === null || num === undefined || num === "") return null;
    
    let s: string;
    if (typeof num === 'number') {
        s = num.toFixed(0);
    } else {
        s = String(num).trim();
        if (s.includes('E') || s.includes('e')) {
            const n = Number(s);
            if (!isNaN(n)) s = n.toFixed(0);
        }
    }

    s = s.replace(/\D/g, ""); // Remove all non-digits
    if (!s) return null;

    // Handle Pakistan prefixes: 923... or 03... (strip, then validate below —
    // stripping alone no longer short-circuits acceptance of junk values)
    if (s.startsWith("923") && s.length === 12) {
        s = s.substring(2);
    } else if (s.startsWith("03") && s.length === 11) {
        s = s.substring(1);
    } else if (s.startsWith("92") && s.length >= 11 && s.length <= 12) {
        s = s.substring(2);
    } else if (s.startsWith("0") && s.length === 11) {
        s = s.substring(1);
    }

    // 🚀 FIX: strict validation — ONLY accept real Pakistani mobile numbers
    // (exactly 10 digits, starts with "3"). This rejects SMS/bank sender
    // codes like 55666665 / 55464445, short-codes like 6255/3737/56789, and
    // garbage/corrupted entries like 4245464945249 / 534942044147414.
    // (Previously an 8-10 digit "landline" exception let sender-code style
    // numbers like 55666665 slip through — removed since this CDR data
    // doesn't contain genuine landlines.)
    if (s.length === 10 && s.startsWith("3")) {
        return s;
    }

    return null;
}

// --- Helper: Exact Call Type Matching ---
function getCallCategory(typeStr: string) {
    const t = typeStr.toLowerCase().replace(/-/g, " ").replace(/\s+/g, " ").trim();
    const IN_CALL = ["incoming", "incoming call", "incomingcall", "call incoming", "callincomig", "voice incoming", "voiceincoming", "incoming voice", "incomingvoice", "mt"];
    const OUT_CALL = ["outgoing", "outgoing call", "outgoingcall", "call outgoing", "calloutgoing", "voice outgoing", "voiceoutgoing", "outgoing voice", "outgoingvoice", "mo"];
    const IN_SMS = ["incoming sms", "incomingsms", "sms incoming", "smsincoming", "mt-sms", "sms-mt"];
    const OUT_SMS = ["outgoing sms", "outgoingsms", "sms outgoing", "smsoutgoing", "mo-sms", "sms-mo"];

    if (IN_SMS.some(k => t === k || t.includes(k))) return "inSms";
    if (OUT_SMS.some(k => t === k || t.includes(k))) return "outSms";
    if (IN_CALL.some(k => t === k || t.includes(k))) return "inCall";
    if (OUT_CALL.some(k => t === k || t.includes(k))) return "outCall";
    return null;
}

// --- Helper: Find Column ---
function findColumn(headers: string[], candidates: string[]): string | null {
    const lowerCandidates = candidates.map(c => c.toLowerCase());
    return headers.find(h => lowerCandidates.includes(h.trim().toLowerCase())) || null;
}

// --- Helper: Find Table Start ---
function findTableHeaders(rows: any[][]) {
    const keywords = ['call', 'type', 'msisdn', 'bnumber', 'a number', 'imei', 'start', 'end', 'party'];
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const values = rows[i].map(v => String(v).toLowerCase());
        const matchCount = values.filter(v => keywords.some(k => v.includes(k))).length;
        if (matchCount >= 2) return { index: i, headers: rows[i].map(String) };
    }
    return { index: 0, headers: rows[0].map(String) };
}

// --- Helper: Parse Date ---
function parseExcelDate(val: any, formatHint: "DMY" | "MDY" | "YMD" = "DMY"): Date {
    if (val instanceof Date) return val;
    if (!val) return new Date(0);
    if (typeof val === 'number') {
        const utc_days  = Math.floor(val - 25569);
        const utc_value = utc_days * 86400;
        const date_info = new Date(utc_value * 1000);
        const fractional_day = val - Math.floor(val) + 0.0000001;
        const total_seconds = Math.floor(86400 * fractional_day);
        const seconds = total_seconds % 60;
        const minutes = Math.floor(total_seconds / 60) % 60;
        const hours   = Math.floor(total_seconds / 3600);
        return new Date(date_info.getFullYear(), date_info.getMonth(), date_info.getDate(), hours, minutes, seconds);
    }

    const s = String(val).trim();

    // Helper: normalize 2-digit year
    const normalizeYear = (y: number) => y < 100 ? (y < 30 ? 2000 + y : 1900 + y) : y;

    // --- YMD: YYYY-MM-DD or YYYY/MM/DD ---
    const ymdMatch = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})([\sT]\d{1,2}:\d{1,2}(:\d{1,2})?)?/);
    if (ymdMatch) {
        const year = parseInt(ymdMatch[1]);
        const month = parseInt(ymdMatch[2]) - 1;
        const day   = parseInt(ymdMatch[3]);
        let hour = 0, min = 0, sec = 0;
        if (ymdMatch[4]) {
            const tp = ymdMatch[4].trim().split(':');
            hour = parseInt(tp[0]); min = parseInt(tp[1]); sec = tp[2] ? parseInt(tp[2]) : 0;
        }
        const d = new Date(year, month, day, hour, min, sec);
        if (!isNaN(d.getTime())) return d;
    }

    // --- DMY / MDY: supports 2 or 4 digit year ---
    const dmMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(\s+\d{1,2}:\d{1,2}(:\d{1,2})?)?/);
    if (dmMatch) {
        const p1   = parseInt(dmMatch[1]);
        const p2   = parseInt(dmMatch[2]);
        const year = normalizeYear(parseInt(dmMatch[3]));

        let day: number, month: number;
        if (p1 > 12) {
            day = p1; month = p2 - 1;          // clearly DMY
        } else if (p2 > 12) {
            day = p2; month = p1 - 1;          // clearly MDY
        } else if (formatHint === "MDY") {
            day = p2; month = p1 - 1;
        } else {
            day = p1; month = p2 - 1;          // default DMY
        }

        let hour = 0, min = 0, sec = 0;
        if (dmMatch[4]) {
            const tp = dmMatch[4].trim().split(':');
            hour = parseInt(tp[0]); min = parseInt(tp[1]); sec = tp[2] ? parseInt(tp[2]) : 0;
        }
        const d = new Date(year, month, day, hour, min, sec);
        if (!isNaN(d.getTime())) return d;
    }

    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date(0) : d;
}

// --- Helper: Auto-Detect Date Format (40-row voting on worksheet cells) ---
function detectDateFormat(
    ws: ExcelJS.Worksheet,
    dateColIdx: number,   // 1-based column index
    headerRowIdx: number  // 1-based row index of header row
): "DMY" | "MDY" | "YMD" {
    const votes = { DMY: 0, MDY: 0, YMD: 0 };
    for (let r = headerRowIdx + 1; r <= ws.rowCount; r++) {
        const cell = ws.getRow(r).getCell(dateColIdx);
        if (!cell || cell.value === null || cell.value === undefined || cell.value === "") continue;

        // Layer 1: numFmt string (most reliable for .xlsx)
        const fmt = (cell.numFmt || "").toLowerCase();
        if (fmt) {
            if (/^yyyy[\/\-]m/.test(fmt))             { votes.YMD++; continue; }
            if (/^(mm|m)[\/\-](dd|d)/.test(fmt))     { votes.MDY++; continue; }
            if (/^(dd|d)[\/\-](mm|m)/.test(fmt))     { votes.DMY++; continue; }
        }

        // Layer 2: cell.text display string (works when numFmt is generic like "@" or "General")
        const raw = (cell.text || (typeof cell.value === "string" ? cell.value : "")).trim();
        if (!raw) continue;

        // YMD: starts with 4-digit year
        if (/^\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(raw)) { votes.YMD++; continue; }

        // DMY or MDY
        const m = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
        if (m) {
            const p1 = parseInt(m[1]);
            const p2 = parseInt(m[2]);
            if (p1 > 12) { votes.DMY++; continue; }   // day first  → DMY
            if (p2 > 12) { votes.MDY++; continue; }   // month first → MDY
            // both ≤ 12: ambiguous, skip
        }
    }

    // Majority wins; tie or zero votes → default DMY
    const max = Math.max(votes.DMY, votes.MDY, votes.YMD);
    if (max === 0)           return "DMY";
    if (votes.YMD === max)  return "YMD";
    if (votes.MDY === max)  return "MDY";
    return "DMY";
}

// --- Helper: Clean Illegal Characters (Prevent Excel Corruption) ---
function cleanString(val: any): any {
    if (typeof val !== "string") return val;
    // Replace control characters (0x00-0x1F) except for newline (0x0A) and carriage return (0x0D)
    // Also limit length if needed, but the primary cause of corruption is invalid XML characters
    return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

// --- Helper: Make Header Keys Unique (ExcelJS Requirement) ---
function makeUniqueKeys(headers: string[]) {
    const seen = new Map<string, number>();
    return headers.map(h => {
        const cleanH = String(h || "Col").trim();
        const count = seen.get(cleanH) || 0;
        seen.set(cleanH, count + 1);
        return count === 0 ? cleanH : `${cleanH}_${count}`;
    });
}

async function processSingleFile(buffer: ArrayBuffer, options: any) {
    const { topN, eyeconTopN, enableLookup, enableEyecon, enableIntel, includeImages, fileName } = options;
    
    const wb = new ExcelJS.Workbook();
    const isCsv = fileName?.toLowerCase().endsWith(".csv");

    if (isCsv) {
        // 🚀 Enhanced CSV Delimiter & Encoding Detection
        const text = new TextDecoder().decode(buffer.slice(0, 8192)); 
        const firstLine = text.split('\n')[0] || "";
        let delimiter = ',';
        if (firstLine.includes(';')) delimiter = ';';
        else if (firstLine.includes('\t')) delimiter = '\t';
        else if (firstLine.includes('|')) delimiter = '|';

        const stream = Readable.from(Buffer.from(buffer));
        await wb.csv.read(stream, { 
            parserOptions: { 
                delimiter,
                quote: '"',
                escape: '"',
                ignoreEmpty: true
            } 
        });
    } else {
        await wb.xlsx.load(buffer);
    }

    const ws = wb.getWorksheet(1) || wb.worksheets[0];
    if (!ws) return null;

    const rawRows: any[][] = [];
    ws.eachRow({ includeEmpty: true }, (row) => {
        const rowData = Array.isArray(row.values) ? row.values.slice(1) : [];
        const processedRow = (rowData as any[]).map(val => {
            if (val && typeof val === 'object') {
                if (val.result !== undefined) return val.result;
                if (val instanceof Date) return val;
                if (val.text !== undefined) return val.text;
                return String(val);
            }
            return val === null || val === undefined ? "" : val;
        });
        rawRows.push(processedRow);
    });

    if (rawRows.length === 0) {
        return null;
    }

    const { index: headerIndex, headers } = findTableHeaders(rawRows);
    const dataRows = rawRows.slice(headerIndex + 1);

    
    const bCol = findColumn(headers, [
        "B Number", "BNUMBER", "b number", "b party", "b_party", "BParty", 
        "CALL_DIALED_NUM", "DIALED_NUMBER", "Dialled Number", "CONNECTED_NUMBER",
        "Other Party", "OTHER_MSISDN", "Destination Number", "Called Number",
        "Dialled No", "Dialed No", "Called No", "Dest No", "Destination No", "B-Number", "B_Number", "B_NUM", "BNUM",
        "Mobile", "Mobile Number", "Phone", "Phone Number", "Contact"
    ]);

    const aCol = findColumn(headers, ["A Number", "ANUMBER", "a party", "a_party", "AParty", "MSISDN", "Subscriber Number", "ORIGINATING_NUMBER", "OWNER_NUMBER", "Subscriber No", "Originating No", "A-Number", "A_Number", "A_NUM", "ANUM", "Calling Number", "Calling No"]);
    const dateCol = findColumn(headers, ["Start Time", "CALL_START_DT_TM", "Start Date", "Datetime", "Date", "STRT_TM", "Time"]);
    
    
    // 🚀 Auto-Detect Date Format via 40-row cell voting (numFmt + text layers)
    let formatHint: "DMY" | "MDY" | "YMD" = "DMY";
    if (dateCol) {
        const dateColIdx1Based = headers.indexOf(dateCol) + 1; // ExcelJS is 1-based
        const headerRowIdx1Based = headerIndex + 1;            // convert to 1-based
        formatHint = detectDateFormat(ws, dateColIdx1Based, headerRowIdx1Based);
    }

    const typeCol = findColumn(headers, ["CallType", "CALL_TYPE", "Type", "Usage Type", "Service Type","Call Type"]);
    const directionCol = findColumn(headers, ["INBOUND_OUTBOUND_IND", "Direction", "Call Direction","Direct"]);
    
    // 🚀 Strict Custom Condition: Strictly prefer Location / Address columns over Site ID
    let addressCol: string | null = null;
    const lowerHeaders = headers.map(h => String(h || "").trim().toLowerCase());
    const preferredCandidates = ["location","Location", "address", "site address", "site_address", "sitelocation", "addr", "site name", "cell name", "tower", "cell id address", "celladdress"];
    for (const cand of preferredCandidates) {
        const foundIdx = lowerHeaders.findIndex(h => h === cand || h.includes(cand));
        if (foundIdx !== -1) {
            addressCol = headers[foundIdx];
            break;
        }
    }
    if (!addressCol) {
        addressCol = findColumn(headers, ["Site ID", "site_id", "Cell ID", "cell_id", "Site Name"]);
    }

    const imeiCol = findColumn(headers, ["IMEI", "imei", "Imei number", "Device IMEI"]);
    const latCol = findColumn(headers, ["Latitude", "Lat", "LATITUDE", "CELL_LAT", "SITE_LAT", "X_COORD", "GPS_LAT", "LATITUTDE", "LATITUD", "LATITIDE"]);
    const lonCol = findColumn(headers, ["Longitude", "Lon", "Long", "LNG", "LONGITUDE", "CELL_LON", "SITE_LON", "CELL_LONG", "SITE_LONG", "Y_COORD", "GPS_LON", "LONGITUTDE", "LONGITUD", "LONGITIDE", "LANGUTIDE", "LANGITUDE"]);
    const lacCol = findColumn(headers, ["LAC ID","LAC_ID", "LAC", "Lac_Id", "lac","Cell Sector"]);
    const cellCol = findColumn(headers, ["Cell_Id", "CELL_ID", "Cell id", "Cell_SITE_ID","Cell ID"]);
    const cellidSpecialCol = findColumn(headers, ["cellid", "cell_id_special" ,"cellidspecial"]);

    const orgNumCol = findColumn(headers, ["call_org_num","CALL ORG NUM", "ORG_NUM","Originating Number"]);
    const dialedNumCol = findColumn(headers, ["CALL_DIALED_NUM","CALL DIALED NUM", "DIALED_NUM", "Dialled Number"]);
    
   

    // Sort rows chronologically for movement tracking
    const jsonData = dataRows.map(row => {
        const obj: any = {};
        headers.forEach((h, i) => { obj[h] = row[i]; });
        const rawDate = dateCol ? obj[dateCol] : null;
        obj._rawDateValue = rawDate; // Preserve original value for the formatted sheet
        obj._dateObj = rawDate ? parseExcelDate(rawDate, formatHint) : new Date(0);
        
        // 🚀 Pre-extract LAC/CELL from special hex column if it exists
        if (cellidSpecialCol) {
            let hexVal = String(obj[cellidSpecialCol] || "").trim();
            if (hexVal.toLowerCase().startsWith("0x")) hexVal = hexVal.substring(2);
            
            if (hexVal && hexVal.length >= 4) {
                try {
                    // Jazz/Huawei Hex Format: Full character reversal (Little Endian nibbles)
                    // Excel logic: MID(4,3,2,1) for LAC, MID(8,7,6,5) for CELL
                    
                    // Extract LAC (First 4 chars)
                    const lacPart = hexVal.substring(0, 4);
                    const lacHex = lacPart.split('').reverse().join('');
                    const lacDec = parseInt(lacHex, 16);
                    if (!isNaN(lacDec)) obj._extractedLac = lacDec;
                    
                    // Extract Cell ID (Remaining chars, usually next 4)
                    if (hexVal.length >= 8) {
                        const cellPart = hexVal.substring(4, 8);
                        const cellHex = cellPart.split('').reverse().join('');
                        const cellDec = parseInt(cellHex, 16);
                        if (!isNaN(cellDec)) obj._extractedCell = cellDec;
                    } else if (hexVal.length > 4) {
                        // Fallback for non-standard lengths
                        const cellPart = hexVal.substring(4);
                        const cellHex = cellPart.split('').reverse().join('');
                        const cellDec = parseInt(cellHex, 16);
                        if (!isNaN(cellDec)) obj._extractedCell = cellDec;
                    }
                } catch (e) {}
            }
        }
        return obj;
    }).sort((a, b) => a._dateObj.getTime() - b._dateObj.getTime());

    // 🚀 Check unique A-Party numbers to see if split is needed
    const aPartySet = new Set<string>();
    jsonData.forEach(row => {
        const rawA = aCol ? row[aCol] : null;
        const cleanA = normalizeNumber(rawA);
        if (cleanA) aPartySet.add(cleanA);
    });

    // Create formatted headers by inserting LAC/CELL after cellidSpecialCol
    const formattedHeaders = [...headers];
    if (cellidSpecialCol) {
        const cellidIdx = formattedHeaders.indexOf(cellidSpecialCol);
        if (cellidIdx !== -1) {
            const toInsert = [];
            if (!headers.includes("LAC_ID")) toInsert.push("LAC_ID");
            if (!headers.includes("CELL_ID")) toInsert.push("CELL_ID");
            if (toInsert.length > 0) {
                formattedHeaders.splice(cellidIdx + 1, 0, ...toInsert);
            }
        }
    }
    const uniqueKeys = makeUniqueKeys(formattedHeaders);

    const colRefs = {
        aCol, bCol, dateCol, typeCol, directionCol, addressCol, imeiCol,
        latCol, lonCol, lacCol, cellCol, cellidSpecialCol,
        orgNumCol, dialedNumCol, formatHint, formattedHeaders, uniqueKeys,
    };

    if (aPartySet.size > 1) {
        // Multiple A-Party numbers detected! Split into individual reports per A-Party number
        const splitZip = new JSZip();
        const cleanBaseName = fileName ? fileName.split('.').slice(0, -1).join('.') : "CDR";
        const usedNames = new Set<string>(); // 🚀 DEBUG/SAFETY: catch filename collisions


        let splitIdx = 0;
        for (const num of Array.from(aPartySet)) {
            splitIdx++;
            const filteredData = jsonData.filter(row => {
                const rawA = aCol ? row[aCol] : null;
                const cleanA = normalizeNumber(rawA);
                return cleanA === num;
            });


            if (filteredData.length > 0) {
                const numBuffer = await buildWorkbookFromData(filteredData, headers, options, colRefs);
                if (numBuffer) {
                    let entryName = `${92 + num}_${cleanBaseName}_Analyzed.xlsx`;
                    // 🚀 SAFETY: if this exact filename was already used (e.g. normalization
                    // collision), make it unique instead of silently overwriting an earlier entry.
                    if (usedNames.has(entryName)) {
                        entryName = `${num}_${cleanBaseName}_${splitIdx}_Analyzed.xlsx`;
                        
                    }
                    usedNames.add(entryName);
                    splitZip.file(entryName, numBuffer);
                } else {
                }
            } else {
            }
        }


        const zipArrayBuffer = await splitZip.generateAsync({ type: "arraybuffer" });
        return { buffer: zipArrayBuffer, isSplitZip: true };
    }

    const singleWbBuffer = await buildWorkbookFromData(jsonData, headers, options, colRefs);
    return singleWbBuffer ? { buffer: singleWbBuffer, isSplitZip: false } : null;
}

// --- Helper: Build analyzed workbook from pre-parsed jsonData ---
async function buildWorkbookFromData(
    jsonData: any[],
    headers: string[],
    options: any,
    colRefs: any
) {
    const {
        topN, eyeconTopN, enableLookup, enableEyecon, enableIntel, includeImages,
    } = options;
    const {
        aCol, bCol, dateCol, typeCol, directionCol, addressCol, imeiCol,
        latCol, lonCol, lacCol, cellCol, cellidSpecialCol,
        orgNumCol, dialedNumCol, formatHint, formattedHeaders, uniqueKeys,
    } = colRefs;

    const mobileSummaryMap = new Map<string, any>();
    const addressSummaryMap = new Map<string, any>();
    const onlyAddressSummaryMap = new Map<string, any>();
    const imeiSummaryMap = new Map<string, any>();
    const callLogMap = new Map<string, any>();
    const nightActivity: any[] = [];
    const mainImeiHistory = new Set<string>();
    const disposableCheck = new Map<string, number>();
    const aPartyNumber = new Set<string>();
    const hourlyActivity = new Array(24).fill(0);
    const dailyActivity = new Array(7).fill(0);
    const locationTimeFreq = new Map<string, number>();
    const uniqueDates = new Set<string>();
    const dailyMovementMap = new Map<string, any[]>();

    jsonData.forEach((row) => {
        const rawA = aCol ? row[aCol] : null;
        const cleanA = normalizeNumber(rawA);

        let finalB: string | null = null;
        if (orgNumCol && dialedNumCol) {
            const cleanOrg = normalizeNumber(row[orgNumCol]);
            const cleanDialed = normalizeNumber(row[dialedNumCol]);
            if (cleanOrg && cleanOrg !== cleanA) finalB = cleanOrg;
            else if (cleanDialed && cleanDialed !== cleanA) finalB = cleanDialed;
            else if (cleanDialed) finalB = cleanDialed;
        } else if (bCol) {
            finalB = normalizeNumber(row[bCol]);
        }

        let rawAddr = addressCol ? String(row[addressCol] || "").trim() : "";
        let rawLat: any = latCol ? row[latCol] : null;
        let rawLon: any = lonCol ? row[lonCol] : null;
        const rawImei = imeiCol ? String(row[imeiCol] || "").trim() : null;
        const dateObj = row._dateObj;

        if (addressCol && addressCol.toLowerCase() === 'sitelocation' && rawAddr.includes('|')) {
            const parts = rawAddr.split('|');
            if (parts.length === 3) {
                const potentialLat = parseFloat(parts[1]);
                const potentialLon = parseFloat(parts[2]);
                if (!isNaN(potentialLat) && !isNaN(potentialLon)) {
                    rawAddr = parts[0].trim();
                    rawLat = potentialLat;
                    rawLon = potentialLon;
                }
            }
        }

        if (cleanA) aPartyNumber.add(cleanA);
        if (rawImei && rawImei !== "None" && rawImei !== "") mainImeiHistory.add(rawImei);

        if (dateObj && dateObj.getTime() > 0) {
            const dStr = dateObj.toISOString().split("T")[0];
            hourlyActivity[dateObj.getHours()]++;
            dailyActivity[dateObj.getDay()]++;
            uniqueDates.add(dStr);

            const hasCoords = (rawLat !== null && rawLat !== undefined && rawLat !== "");
            const hasAddr = rawAddr && rawAddr !== "None" && rawAddr !== "";
            if (hasAddr || hasCoords) {
                const locationKey = rawAddr || `${rawLat},${rawLon}`;
                const key = `${dateObj.getDay()}-${dateObj.getHours()}-${locationKey}`;
                locationTimeFreq.set(key, (locationTimeFreq.get(key) || 0) + 1);
                const currentMovements = dailyMovementMap.get(dStr) || [];
                const lastMove = currentMovements[currentMovements.length - 1];
                if (!lastMove || lastMove.addr !== rawAddr || lastMove.lat !== rawLat || lastMove.lon !== rawLon) {
                    currentMovements.push({ time: dateObj.toISOString().substring(11, 19), addr: rawAddr || `Coords: ${rawLat}, ${rawLon}`, lat: rawLat, lon: rawLon });
                    dailyMovementMap.set(dStr, currentMovements);
                }
            }
        }

        if (finalB) {
            disposableCheck.set(finalB, (disposableCheck.get(finalB) || 0) + 1);
            const hour = dateObj.getHours();
            if (dateObj.getTime() > 0 && (hour >= 0 && hour <= 5)) {
                nightActivity.push({ number: finalB, time: dateObj.toISOString().replace("T", " ").substring(0, 19), type: directionCol ? (row[directionCol] || "N/A") : "N/A", location: rawAddr || "N/A" });
            }
            const stats = mobileSummaryMap.get(finalB) || { count: 0, start: dateObj, end: dateObj };
            stats.count++;
            if (dateObj.getTime() > 0) {
                if (stats.start.getTime() === 0 || dateObj < stats.start) stats.start = dateObj;
                if (dateObj > stats.end) stats.end = dateObj;
            }
            mobileSummaryMap.set(finalB, stats);

            const log = callLogMap.get(finalB) || { inSms: 0, outSms: 0, inCall: 0, outCall: 0 };
            const typeStr = `${directionCol ? row[directionCol] : ""} ${typeCol ? row[typeCol] : ""}`;
            const category = getCallCategory(typeStr);
            if (category) log[category]++;
            callLogMap.set(finalB, log);
        }

        const lacVal = row._extractedLac !== undefined ? row._extractedLac : (lacCol ? row[lacCol] : null);
        const cellVal = row._extractedCell !== undefined ? row._extractedCell : (cellCol ? row[cellCol] : null);
        const groupKey = cellVal ? `CELL-${cellVal}` : (rawAddr || null);

        if (groupKey && groupKey !== "None" && groupKey !== "") {
            const stats = addressSummaryMap.get(groupKey) || { count: 0, start: dateObj, end: dateObj, lat: null, lon: null, lac: lacVal, cell: cellVal, addr: rawAddr };
            stats.count++;
            if (dateObj.getTime() > 0) {
                if (stats.start.getTime() === 0 || dateObj < stats.start) stats.start = dateObj;
                if (dateObj > stats.end) stats.end = dateObj;
            }
            if (stats.lat === null && rawLat !== null && rawLat !== '') stats.lat = rawLat;
            if (stats.lon === null && rawLon !== null && rawLon !== '') stats.lon = rawLon;
            if (!stats.addr && rawAddr && rawAddr !== "None") stats.addr = rawAddr;
            if (!stats.lac && lacVal) stats.lac = lacVal;
            if (!stats.cell && cellVal) stats.cell = cellVal;
            addressSummaryMap.set(groupKey, stats);
        }

        if (rawAddr && rawAddr !== "None" && rawAddr !== "") {
            const stats = onlyAddressSummaryMap.get(rawAddr) || { count: 0, start: dateObj, end: dateObj, lat: null, lon: null, lac: lacVal, cell: cellVal };
            stats.count++;
            if (dateObj.getTime() > 0) {
                if (stats.start.getTime() === 0 || dateObj < stats.start) stats.start = dateObj;
                if (dateObj > stats.end) stats.end = dateObj;
            }
            if (rawLat !== null && rawLat !== '' && stats.lat === null) stats.lat = rawLat;
            if (rawLon !== null && rawLon !== '' && stats.lon === null) stats.lon = rawLon;
            if (!stats.lac && lacVal) stats.lac = lacVal;
            if (!stats.cell && cellVal) stats.cell = cellVal;
            onlyAddressSummaryMap.set(rawAddr, stats);
        }

        if (rawImei && rawImei !== "None" && rawImei !== "") {
            const stats = imeiSummaryMap.get(rawImei) || { count: 0, start: dateObj, end: dateObj };
            stats.count++;
            if (dateObj.getTime() > 0) {
                if (stats.start.getTime() === 0 || dateObj < stats.start) stats.start = dateObj;
                if (dateObj > stats.end) stats.end = dateObj;
            }
            imeiSummaryMap.set(rawImei, stats);
        }
    });


    if (mobileSummaryMap.size === 0 && addressSummaryMap.size === 0 && imeiSummaryMap.size === 0) {
        return null;
    }

    const mobileSummary = Array.from(mobileSummaryMap.entries()).map(([num, s]) => ({
        "Mobile Number": num, "Count": s.count,
        "Starting Date": s.start.getTime() > 0 ? s.start : "N/A",
        "Ending Date": s.end.getTime() > 0 ? s.end : "N/A",
        "Eyecon Name": "", "Name": "", "CNIC": "", "Address": "",
        "Other Names": "", "Other Addresses": "", "Other Numbers": ""
    })).sort((a, b) => b.Count - a.Count);

    const cache = new Map<string, any>();
    if (enableLookup) {
        const topSim = mobileSummary.slice(0, topN);
        for (let i = 0; i < topSim.length; i += 10) {
            const batch = topSim.slice(i, i + 10);
            await Promise.all(batch.map(async (rec) => {
                const q = "0" + rec["Mobile Number"];
                const data = await fetchSimInfo(q);
                if (data) {
                    rec["Name"] = data.name; rec["CNIC"] = " " + data.cnic; rec["Address"] = data.address;
                    rec["Other Names"] = data.all_names; rec["Other Addresses"] = data.all_addresses; rec["Other Numbers"] = data.all_numbers;
                    cache.set(rec["Mobile Number"], { ...cache.get(rec["Mobile Number"]), name: data.name, cnic: data.cnic, address: data.address, other_names: data.all_names, other_addresses: data.all_addresses, other_numbers: data.all_numbers });
                } else {
                    rec["Name"] = " "; rec["CNIC"] = " "; rec["Address"] = " ";
                    rec["Other Names"] = " "; rec["Other Addresses"] = " "; rec["Other Numbers"] = " ";
                    cache.set(rec["Mobile Number"], { ...cache.get(rec["Mobile Number"]), name: " ", cnic: " ", address: " " });
                }
            }));
            if (i + 10 < topSim.length) await new Promise(resolve => setTimeout(resolve, 100));
        }
    }
    if (enableEyecon) {
        const topEye = mobileSummary.slice(0, eyeconTopN);
        const eyeconBatchSize = 5;
        for (let i = 0; i < topEye.length; i += eyeconBatchSize) {
            const batch = topEye.slice(i, i + eyeconBatchSize);
            await Promise.all(batch.map(async (rec) => {
                const eyeData = await fetchEyeconInfo(rec["Mobile Number"]);
                if (eyeData) {
                    rec["Eyecon Name"] = eyeData.name;
                    cache.set(rec["Mobile Number"], { ...cache.get(rec["Mobile Number"]), eye: eyeData.name, eyeImage: eyeData.image, eyeFb: eyeData.facebook });
                } else {
                    rec["Eyecon Name"] = " ";
                }
            }));
        }
    }

    const outWb = new ExcelJS.Workbook();
    const sRaw = outWb.addWorksheet("Formatted Data");
    sRaw.columns = formattedHeaders.map((h: string, i: number) => ({ header: String(h || `Col_${i}`), key: uniqueKeys[i], width: 15 }));

    jsonData.forEach(row => {
        const cleanRow: any = {};
        formattedHeaders.forEach((h: string, i: number) => {
            const key = uniqueKeys[i];
            let val: any = null;
            if (h === "LAC_ID" && row._extractedLac !== undefined) {
                val = row._extractedLac;
            } else if (h === "CELL_ID" && row._extractedCell !== undefined) {
                val = row._extractedCell;
            } else if (h === dateCol) {
                val = row._dateObj && row._dateObj.getTime() > 0 ? row._dateObj : row._rawDateValue;
            } else {
                val = row[h];
                if (!(val instanceof Date)) {
                    val = cleanString(val);
                    const strVal = String(val);
                    if (/^\d{10,}$/.test(strVal)) val = " " + strVal;
                }
            }
            cleanRow[key] = val;
        });
        sRaw.addRow(cleanRow);
    });

    if (dateCol) {
        const dateHeaderIdx = formattedHeaders.indexOf(dateCol);
        if (dateHeaderIdx !== -1) {
            const dateColKey = uniqueKeys[dateHeaderIdx];
            const column = sRaw.getColumn(dateColKey);
            column.numFmt = "yyyy-mm-dd hh:mm:ss";
            column.width = 22;
        }
    }

    const s1 = outWb.addWorksheet("Mobile Numbers");
    const s1Cols: any[] = [{ header: "Mobile Number", key: "Mobile Number", width: 15 }];
    if (enableEyecon) {
        s1Cols.push({ header: "Eyecon Name", key: "Eyecon Name", width: 40 });
        if (includeImages === true) {
            s1Cols.push({ header: "Eyecon Image", key: "eyeImage", width: 15 });
            s1Cols.push({ header: "Facebook Link", key: "eyeFb", width: 15 });
        }
    }
    if (enableLookup) {
        s1Cols.push(
            { header: "Name", key: "Name", width: 25 },
            { header: "Other Names", key: "Other Names", width: 40 },
            { header: "CNIC", key: "CNIC", width: 20 },
            { header: "Address", key: "Address", width: 45 },
            { header: "Other Addresses", key: "Other Addresses", width: 45 },
            { header: "Other Numbers", key: "Other Numbers", width: 50 }
        );
    }
    s1Cols.push(
        { header: "Start", key: "Starting Date", width: 20 },
        { header: "End", key: "Ending Date", width: 20 },
        { header: "Count", key: "Count", width: 10 }
    );
    s1.columns = s1Cols;
    s1.getColumn("Starting Date").numFmt = "yyyy-mm-dd hh:mm:ss";
    s1.getColumn("Ending Date").numFmt = "yyyy-mm-dd hh:mm:ss";

    const safeLink = (url: string) => {
        if (!url || typeof url !== "string") return "";
        if (url.startsWith("data:") || url.length > 2000) return "Image/Link Attached";
        return { text: "Open Link", hyperlink: url };
    };

    mobileSummary.forEach(rec => {
        const num = rec["Mobile Number"];
        const c = cache.get(num) || null;
        const rowData: any = {
            ...rec,
            "Eyecon Name": cleanString(c ? (c.eye || " ") : ""),
            "Name": cleanString(c ? (c.name || " ") : ""),
            "Other Names": cleanString(c ? (c.other_names || " ") : ""),
            "CNIC": cleanString(c ? (c.cnic ? " " + c.cnic : " ") : ""),
            "Address": cleanString(c ? (c.address || " ") : ""),
            "Other Addresses": cleanString(c ? (c.other_addresses || " ") : ""),
            "Other Numbers": cleanString(c ? (c.other_numbers || " ") : ""),
        };
        if (enableEyecon && includeImages === true) {
            rowData.eyeImage = safeLink(c?.eyeImage);
            rowData.eyeFb = safeLink(c?.eyeFb);
        }
        s1.addRow(rowData);
    });

    const s2 = outWb.addWorksheet("Call Logs");
    const logs = Array.from(callLogMap.entries()).map(([num, log]) => {
        const c = cache.get(num) || null;
        const ms = mobileSummaryMap.get(num);
        const logEntry: any = {
            num, start: ms.start.getTime() > 0 ? ms.start : "N/A", end: ms.end.getTime() > 0 ? ms.end : "N/A",
            name: cleanString(c ? (c.name || " ") : ""), eye: cleanString(c ? (c.eye || " ") : ""),
            cnic: cleanString(c ? (c.cnic ? " " + c.cnic : " ") : ""), addr: cleanString(c ? (c.address || " ") : ""),
            inS: log.inSms, outS: log.outSms, inC: log.inCall, outC: log.outCall, total: ms.count
        };
        if (enableEyecon && includeImages === true) {
            logEntry.eyeImage = safeLink(c?.eyeImage);
            logEntry.eyeFb = safeLink(c?.eyeFb);
        }
        return logEntry;
    }).sort((a, b) => b.total - a.total);

    const s2Cols: any[] = [];
    s2Cols.push({ header: "B-Party", key: "num", width: 15 });
    if (enableEyecon) {
        s2Cols.push({ header: "Eyecon", key: "eye", width: 40 });
        if (includeImages === true) {
            s2Cols.push({ header: "Eyecon Image", key: "eyeImage", width: 15 });
            s2Cols.push({ header: "Facebook Link", key: "eyeFb", width: 15 });
        }
    }
    if (enableLookup) {
        s2Cols.push({ header: "Name", key: "name", width: 25 });
        s2Cols.push({ header: "CNIC", key: "cnic", width: 18 });
        s2Cols.push({ header: "Address", key: "addr", width: 45 });
    }
    s2Cols.push({ header: "Start Date", key: "start", width: 20 });
    s2Cols.push({ header: "End Date", key: "end", width: 20 });
    s2Cols.push(
        { header: "In-SMS", key: "inS", width: 10 },
        { header: "Out-SMS", key: "outS", width: 10 },
        { header: "In-Call", key: "inC", width: 10 },
        { header: "Out-Call", key: "outC", width: 10 },
        { header: "Total", key: "total", width: 10 }
    );
    s2.columns = s2Cols;
    s2.getColumn("start").numFmt = "yyyy-mm-dd hh:mm:ss";
    s2.getColumn("end").numFmt = "yyyy-mm-dd hh:mm:ss";
    s2.addRows(logs);

    if (addressSummaryMap.size > 0) {
        const s3 = outWb.addWorksheet("Addresses");
        s3.columns = [
            { header: "CELL_ID", key: "cell", width: 12 }, { header: "LAC_ID", key: "lac", width: 12 },
            { header: "Count", key: "count", width: 10 }, { header: "Site Address", key: "addr", width: 60 },
            { header: "Latitude", key: "lat", width: 15 }, { header: "Longitude", key: "lon", width: 15 },
            { header: "Date From", key: "start", width: 20 }, { header: "Date To", key: "end", width: 20 }
        ];
        s3.getColumn("start").numFmt = "yyyy-mm-dd hh:mm:ss";
        s3.getColumn("end").numFmt = "yyyy-mm-dd hh:mm:ss";
        s3.addRows(Array.from(addressSummaryMap.entries()).map(([k, s]) => ({
            addr: cleanString(s.addr) || "N/A", count: s.count, lac: s.lac, cell: s.cell,
            lat: s.lat, lon: s.lon, start: s.start.getTime() > 0 ? s.start : "N/A", end: s.end.getTime() > 0 ? s.end : "N/A"
        })).sort((a, b) => b.count - a.count));
    }

    if (onlyAddressSummaryMap.size > 0) {
        const s3b = outWb.addWorksheet("OnlyAddresses");
        s3b.columns = [
            { header: "Site Address", key: "addr", width: 60 }, { header: "Count", key: "count", width: 10 },
            { header: "LAC_ID", key: "lac", width: 12 }, { header: "CELL_ID", key: "cell", width: 12 },
            { header: "Latitude", key: "lat", width: 15 }, { header: "Longitude", key: "lon", width: 15 },
            { header: "Start", key: "start", width: 20 }, { header: "End", key: "end", width: 20 }
        ];
        s3b.getColumn("start").numFmt = "yyyy-mm-dd hh:mm:ss";
        s3b.getColumn("end").numFmt = "yyyy-mm-dd hh:mm:ss";
        s3b.addRows(Array.from(onlyAddressSummaryMap.entries()).map(([addr, s]) => ({
            addr: cleanString(addr), count: s.count, lac: s.lac, cell: s.cell,
            lat: s.lat, lon: s.lon, start: s.start.getTime() > 0 ? s.start : "N/A", end: s.end.getTime() > 0 ? s.end : "N/A"
        })).sort((a, b) => b.count - a.count));
    }

    if (imeiSummaryMap.size > 0) {
        const s4 = outWb.addWorksheet("IMEI Numbers");
        s4.columns = [{ header: "IMEI Number", key: "imei", width: 25 }, { header: "Count", key: "count", width: 10 }, { header: "Start", key: "start", width: 20 }, { header: "End", key: "end", width: 20 }];
        s4.getColumn("start").numFmt = "yyyy-mm-dd hh:mm:ss";
        s4.getColumn("end").numFmt = "yyyy-mm-dd hh:mm:ss";
        s4.addRows(Array.from(imeiSummaryMap.entries()).map(([i, s]) => ({
            imei: " " + i, count: s.count,
            start: s.start.getTime() > 0 ? s.start : "N/A", end: s.end.getTime() > 0 ? s.end : "N/A"
        })).sort((a, b) => b.count - a.count));
    }

    if (enableIntel) {
        const sIntel = outWb.addWorksheet("Intelligence Report");
        sIntel.columns = [{ key: "label", width: 35 }, { key: "v1", width: 40 }, { key: "v2", width: 25 }, { key: "v3", width: 50 }];
        const addHeader = (text: string, color: string = "FF1E3A8A") => {
            const row = sIntel.addRow([cleanString(text).toUpperCase()]);
            row.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
            row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
            sIntel.addRow([]);
        };
        const addSubHeader = (text: string) => {
            const row = sIntel.addRow([cleanString(text)]);
            row.font = { bold: true, size: 10, color: { argb: "FF1E3A8A" } };
            row.border = { bottom: { style: "thin" } };
        };
        addHeader("CDR INVESTIGATION INTELLIGENCE SUMMARY", "FF1E3A8A");
        addSubHeader("SUSPECT PROFILE & DEVICE HISTORY");
        const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const maxDayIndex = dailyActivity.indexOf(Math.max(...dailyActivity));
        sIntel.addRow(["Primary MSISDN(s)", Array.from(aPartyNumber).join(", ") || "N/A"]);
        sIntel.addRow(["Handset IMEI History", Array.from(mainImeiHistory).join(", ") || "N/A"]);
        sIntel.addRow(["Total Days in CDR", uniqueDates.size]);
        sIntel.addRow(["Most Active Day", daysOfWeek[maxDayIndex]]);
        sIntel.addRow(["Total Unique Contacts", mobileSummaryMap.size]);
        sIntel.addRow(["Total Locations Visited", addressSummaryMap.size]);
        sIntel.addRow([]);
        addSubHeader("PATTERN OF LIFE (HOURLY ACTIVITY BREAKDOWN)");
        sIntel.addRow(["Hour", "Activity Count", "Percentage", "Visualization"]);
        const totalCalls = hourlyActivity.reduce((a, b) => a + b, 0);
        const maxActivity = Math.max(...hourlyActivity);
        hourlyActivity.forEach((count, hour) => {
            const pct = totalCalls > 0 ? ((count / totalCalls) * 100).toFixed(1) : "0";
            const bar = "█".repeat(Math.round(count / (totalCalls || 1) * 50));
            const hStr = `${hour.toString().padStart(2, '0')}:00 - ${(hour + 1).toString().padStart(2, '0')}:00`;
            const row = sIntel.addRow([hStr, count, pct + "%", bar]);
            if (count > 0 && count === maxActivity) row.font = { color: { argb: "FFFF0000" }, bold: true };
        });
        sIntel.addRow([]);
        addHeader("LOCATION-TIME CORRELATION (PREDICTIVE ANALYSIS)", "FF1E3A8A");
        sIntel.addRow(["Where is the suspect most likely to be at a specific time?"]);
        sIntel.addRow(["Day", "Time Window", "Most Frequent Location", "Confidence (Total Hits)"]);
        const groupMap = new Map<string, { loc: string, count: number }>();
        locationTimeFreq.forEach((count, key) => {
            const [day, hour, ...locArr] = key.split("-");
            const loc = locArr.join("-");
            const groupKey = `${day}-${hour}`;
            if (!groupMap.has(groupKey) || count > groupMap.get(groupKey)!.count) groupMap.set(groupKey, { loc, count });
        });
        const sortedGroups = Array.from(groupMap.entries()).sort((a, b) => b[1].count - a[1].count).slice(0, 15);
        sortedGroups.forEach(([key, val]) => {
            const [dayIdx, hour] = key.split("-");
            const timeStr = `${hour.padStart(2, '0')}:00 - ${(parseInt(hour) + 1).toString().padStart(2, '0')}:00`;
            sIntel.addRow([daysOfWeek[parseInt(dayIdx)], timeStr, cleanString(val.loc), val.count]);
        });
        sIntel.addRow([]);
        addHeader("SUSPICIOUS NIGHT ACTIVITY (12 AM - 5 AM)", "FF991B1B");
        sIntel.addRow(["Number", "Timestamp", "Type", "Location"]);
        nightActivity.slice(0, 30).forEach(n => { sIntel.addRow([n.number, n.time, n.type, cleanString(n.location)]); });
        if (nightActivity.length === 0) sIntel.addRow(["No suspicious night activity found."]);
        sIntel.addRow([]);
        addHeader("TOP 5 PRIORITY CONTACTS", "FF065F46");
        sIntel.addRow(["Rank", "Mobile Number", "Total Contact Count", "First Seen", "Last Seen"]);
        mobileSummary.slice(0, 5).forEach((m, i) => {
            sIntel.addRow([i + 1, m["Mobile Number"], m["Count"], m["Starting Date"], m["Ending Date"]]);
        });
        sIntel.addRow([]);
        addHeader("DISPOSABLE SIM ALERT (Single-Use Numbers)", "FF854D0E");
        sIntel.addRow(["Criminals often use a SIM once and discard it."]);
        sIntel.addRow(["S.No", "Number", "Contact Timestamp", "Location (if avail)"]);
        let discCount = 0;
        for (const [num, count] of disposableCheck.entries()) {
            if (count === 1 && discCount < 30) {
                const ms = mobileSummaryMap.get(num);
                sIntel.addRow([discCount + 1, num, ms?.start.toISOString().replace("T", " ").substring(0, 19) || "N/A"]);
                discCount++;
            }
        }
        if (discCount === 0) sIntel.addRow(["No single-use numbers detected."]);
        sIntel.eachRow((row: any) => {
            row.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
        });
    }

    outWb.worksheets.forEach((ws: any) => {
        const headerRow = ws.getRow(1);
        headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
        headerRow.alignment = { horizontal: "center" };
        ws.columns?.forEach((col: any, colIdx: number) => {
            if (!col) return;
            const headerCell = headerRow.getCell(colIdx + 1);
            headerCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F81BD" } };
            const isEyecon = String(headerCell.value || "").toLowerCase().includes("eyecon");
            col.eachCell?.((cell: any) => {
                cell.alignment = { horizontal: "center", vertical: "middle", wrapText: isEyecon };
            });
            if (isEyecon) col.width = 40;
        });
    });

    return await outWb.xlsx.writeBuffer();
}

export async function POST(req: NextRequest) {
    let publicIdsToClean: string[] = [];
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get("sessionToken")?.value;
        if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const decoded: any = jwt.verify(token, SECRET);

        const formData = await req.formData();

        const topN = parseInt(formData.get("top_n") as string || "15");
        const eyeconTopN = parseInt(formData.get("eyecon_top_n") as string || "15");
        const enableLookup = formData.get("enable_lookup") === "true";
        const enableEyecon = formData.get("enable_eyecon") === "true";
        const enableIntel = formData.get("enable_intel") === "true";
        const includeImages = formData.get("include_images") === "true";

        const cloudinaryUrls: string[] = [];
        const cloudinaryPublicIds: string[] = [];
        const fileNames: string[] = [];
        
        let idx = 0;
        while (formData.has(`cloudinaryUrls[${idx}]`)) {
            cloudinaryUrls.push(formData.get(`cloudinaryUrls[${idx}]`) as string);
            cloudinaryPublicIds.push(formData.get(`cloudinaryPublicIds[${idx}]`) as string);
            fileNames.push(formData.get(`fileNames[${idx}]`) as string);
            idx++;
        }
        
        publicIdsToClean = [...cloudinaryPublicIds];

        if (cloudinaryUrls.length === 0) return NextResponse.json({ error: "No files provided" }, { status: 400 });

        const totalTokensNeeded = cloudinaryUrls.length * 60;
        const tokenCheck = await checkAndDeductTokens(decoded.uid, decoded.role, totalTokensNeeded);
        if (!tokenCheck.success) return NextResponse.json({ error: tokenCheck.error }, { status: 403 });

        if (enableEyecon) {
            const eyeconCheck = await checkAndDeductEyeconTokens(decoded.uid, decoded.role, eyeconTopN * cloudinaryUrls.length);
            if (!eyeconCheck.success) return NextResponse.json({ error: eyeconCheck.error }, { status: 403 });
        }

        const zip = new JSZip();
        let singleFileBuffer: any = null;
        let singleFileName = "";
        // 🚀 FIX: track whether any file (even a single upload) got split into
        // multiple A-Party reports, so the "single file" fast-path below doesn't
        // incorrectly assume no data was extracted.
        let anySplitOccurred = false;

        for (let i = 0; i < cloudinaryUrls.length; i++) {
            const url = cloudinaryUrls[i];
            const fileName = fileNames[i];
            
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to download ${fileName} from Cloudinary`);
            const buffer = await res.arrayBuffer();
            
            const result = await processSingleFile(buffer, { topN, eyeconTopN, enableLookup, enableEyecon, enableIntel, includeImages, fileName });
            if (result && result.buffer) {
                if (result.isSplitZip) {
                    anySplitOccurred = true; // 🚀 Mark that multiple A-Party numbers were split into individual files
                    const innerZip = await JSZip.loadAsync(result.buffer);
                    const innerFileNames = Object.keys(innerZip.files);
                    for (const innerFileName of innerFileNames) {
                        const innerContent = await innerZip.files[innerFileName].async("arraybuffer");
                        if (zip.files[innerFileName]) {
                        }
                        zip.file(innerFileName, innerContent);
                    }
                } else {
                    const outFileName = fileName.split('.').slice(0, -1).join('.') + "_Analyzed.xlsx";
                    zip.file(outFileName, result.buffer);
                    if (cloudinaryUrls.length === 1) {
                        singleFileBuffer = result.buffer;
                        singleFileName = outFileName;
                    }
                }
            }
        }

        // 🚀 DEBUG: final tally right before we decide single-file vs zip response

        // 🚀 LOG USAGE ONLY ON SUCCESS
        await logToolUsage(decoded, "Excel Analyzer", { 
            fileCount: cloudinaryUrls.length,
            lookupCount: enableLookup ? (topN * cloudinaryUrls.length) : 0,
            eyeconCount: enableEyecon ? (eyeconTopN * cloudinaryUrls.length) : 0
        });

        // 🚀 FIX: only take the "single xlsx file" fast-path when the single
        // uploaded file did NOT get split into multiple A-Party reports.
        // If it did split, we fall through to the ZIP response below, which
        // already contains all the split analyzed files.
        if (cloudinaryUrls.length === 1 && !anySplitOccurred) {
            if (singleFileBuffer) {
                return new NextResponse(singleFileBuffer as any, {
                    status: 200,
                    headers: {
                        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        "Content-Disposition": `attachment; filename="${singleFileName}"`,
                    },
                });
            } else {
                return NextResponse.json({ error: "No data could be extracted from the file. Please ensure it contains valid mobile numbers and supported column headers." }, { status: 422 });
            }
        }

        if (Object.keys(zip.files).length === 0) {
            return NextResponse.json({ error: "No data could be extracted from any of the provided files. Please check the formats." }, { status: 422 });
        }

        const zipBuffer = await zip.generateAsync({ type: "arraybuffer" });
        return new NextResponse(zipBuffer as any, {
            status: 200,
            headers: {
                "Content-Type": "application/zip",
                "Content-Disposition": `attachment; filename="Analysis_Package_${Date.now()}.zip"`,
            },
        });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
