#include <winsock2.h>
#include <windows.h>
#include <iostream>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <ctime>
#include <thread>
#include <mutex>
#include "json.hpp"
#include "httplib.h"

using namespace std;
using json = nlohmann::json;

// ================= CẤU TRÚC DỮ LIỆU =================
enum TrangThai { CHUA_LAM = 0, DANG_LAM = 1, HOAN_THANH = 2 };

struct NhiemVu {
    string ten;
    int thoi_gian_giay;
    int thoi_gian_da_lam;
    TrangThai trang_thai;
    vector<string> link_duoc_phep;
};

string xoa_ky_tu_thua(string chuoi) {
    string ket_qua = "";
    for (int i = 0; i < chuoi.length(); i++) {
        if (chuoi[i] != '\r' && chuoi[i] != '\n') ket_qua += chuoi[i];
    }
    return ket_qua;
}

string chuyen_chu_thuong(string chuoi) {
    for (int i = 0; i < chuoi.length(); i++) {
        if (chuoi[i] >= 'A' && chuoi[i] <= 'Z') chuoi[i] = chuoi[i] + 32;
    }
    return chuoi;
}

// ================= GLOBAL STATE =================
vector<NhiemVu> ds_nhiemvu;
int index_dang_lam = -1;
bool dang_tam_dung = false;
bool hop_le_hien_tai = true;
bool da_ghi_log = false;
mutex ds_mutex;
HWND console_window = GetConsoleWindow();

// ================= HỆ THỐNG & UTILS =================
string lay_tieu_de_cua_so() {
    HWND h = GetForegroundWindow();
    wchar_t w_tieu_de[512];
    // Dùng GetWindowTextW để lấy tiếng Việt có dấu
    GetWindowTextW(h, w_tieu_de, 512);

    char c_tieu_de[1024];
    // Dịch nó sang dạng string UTF-8
    WideCharToMultiByte(CP_UTF8, 0, w_tieu_de, -1, c_tieu_de, 1024, NULL, NULL);
    return string(c_tieu_de);
}
bool da_xong_het(vector<NhiemVu>& ds) {
    for (auto& nv : ds) {
        if (nv.trang_thai != HOAN_THANH) return false;
    }
    return true;
}

// ================= XỬ LÝ FILE =================
vector<NhiemVu> doc_file() {
    vector<NhiemVu> ds;
    ifstream f("nhiemvu.csv");
    string dong, ten, giay, link;

    if (f.is_open()) {
        getline(f, dong);
        while (getline(f, dong)) {
            stringstream ss(dong);
            getline(ss, ten, ',');
            getline(ss, giay, ',');
            getline(ss, link, ',');

            if (ten.empty() || giay.empty()) continue;

            NhiemVu nv;
            nv.ten = ten;
            try {
                nv.thoi_gian_giay = stoi(giay);
            }
            catch (...) {
                continue;
            }
            nv.thoi_gian_da_lam = 0;
            nv.trang_thai = CHUA_LAM;

            stringstream ss2(link);
            string tmp;
            while (getline(ss2, tmp, ';')) {
                tmp = xoa_ky_tu_thua(tmp);
                tmp = chuyen_chu_thuong(tmp);
                if (!tmp.empty()) nv.link_duoc_phep.push_back(tmp);
            }

            ds.push_back(nv);
        }
        f.close();
    }
    return ds;
}

void luu_tien_do(vector<NhiemVu>& ds) {
    ofstream f("tien_do.txt");
    for (auto& nv : ds) {
        f << nv.ten << " | Da lam: " << nv.thoi_gian_da_lam << "s | Trang thai: " << nv.trang_thai << endl;
    }
    f.close();
}

void ghi_nhat_ky(string ten_nhiem_vu, string ung_dung_la) {
    ofstream f("nhat_ky_xao_nhang.txt", ios::app);
    if (f.is_open()) {
        time_t bay_gio = time(0);
        char* dt = ctime(&bay_gio);
        string s_dt = dt;
        if (s_dt.length() > 0) s_dt.pop_back();
        if (!s_dt.empty()) s_dt.pop_back();

        f << "[" << s_dt << "] Nhiem vu: " << ten_nhiem_vu 
          << " | Bi gian doan boi: " << ung_dung_la << endl;
        f.flush();
        f.close();
    }
}

void thu_nho_app_la() {
    HWND curr = GetForegroundWindow();
    HWND mine = GetConsoleWindow();
    char cls[256];
    GetClassNameA(curr, cls, sizeof(cls));
    string s = cls;

    if (curr != mine && s != "Progman" && s != "WorkerW" && s != "Shell_TrayWnd") {
        ShowWindow(curr, SW_MINIMIZE);
    }
}

// ================= THREAD CHỈ ĐẶC XỬ LÝ KIỂM TRA XAO NHÃNG =================
void thread_kiem_tra_xao_nhang() {
    DWORD lastTick = GetTickCount();

    while (true) {
        Sleep(100);

        lock_guard<mutex> lock(ds_mutex);

        if (index_dang_lam < 0 || index_dang_lam >= (int)ds_nhiemvu.size()) {
            continue;
        }

        if (ds_nhiemvu[index_dang_lam].trang_thai != DANG_LAM || dang_tam_dung) {
            continue;
        }

        DWORD now = GetTickCount();
        if (now - lastTick >= 1000) {
            lastTick += 1000u * ((now - lastTick) / 1000u);

            HWND curr = GetForegroundWindow();
            string title = lay_tieu_de_cua_so();
            title = chuyen_chu_thuong(title); // Thêm dòng này vào
            bool hop_le = false;

            for (auto& ok : ds_nhiemvu[index_dang_lam].link_duoc_phep) {
                if (!ok.empty() && title.find(ok) != string::npos) {
                    hop_le = true;
                    break;
                }
            }

            hop_le_hien_tai = hop_le;

            if (hop_le) {
                ds_nhiemvu[index_dang_lam].thoi_gian_da_lam++;
                da_ghi_log = false;
            }
            else {
                if (!da_ghi_log) {
                    ghi_nhat_ky(ds_nhiemvu[index_dang_lam].ten, title);
                    da_ghi_log = true;
                }
                Beep(1000, 200);
                thu_nho_app_la();
            }

            if (ds_nhiemvu[index_dang_lam].thoi_gian_da_lam % 5 == 0) {
                luu_tien_do(ds_nhiemvu);
            }

            // Kiểm tra xem nhiệm vụ đã hoàn thành chưa
            if (ds_nhiemvu[index_dang_lam].thoi_gian_da_lam >= ds_nhiemvu[index_dang_lam].thoi_gian_giay) {
                ds_nhiemvu[index_dang_lam].trang_thai = HOAN_THANH;
                index_dang_lam = -1;
                luu_tien_do(ds_nhiemvu);
            }
        }
    }
}

// ================= API ENDPOINTS =================
json nhiem_vu_to_json(const NhiemVu& nv) {
    json j;
    j["ten"] = nv.ten;
    j["thoi_gian_giay"] = nv.thoi_gian_giay;
    j["thoi_gian_da_lam"] = nv.thoi_gian_da_lam;
    j["trang_thai"] = nv.trang_thai;
    j["link_duoc_phep"] = nv.link_duoc_phep;
    return j;
}

int main() {
    SetConsoleCP(65001);
    SetConsoleOutputCP(65001);
    
    cout << "========== DEBUG INFO ==========" << endl;
    cout << "Dang tai nhiem vu..." << endl;
    
    ifstream check("nhiemvu.csv");
    if (!check.is_open()) {
        cerr << "[ERROR] File nhiemvu.csv khong ton tai!" << endl;
        Sleep(5000);
        return 1;
    }
    check.close();
    
    ds_nhiemvu = doc_file();
    
    cout << "So nhiem vu da load: " << ds_nhiemvu.size() << endl;
    
    if (ds_nhiemvu.empty()) {
        cerr << "[ERROR] Khong tim thay nhiem vu nao!" << endl;
        Sleep(5000);
        return 1;
    }
    
    cout << "Danh sach nhiem vu:" << endl;
    for (int i = 0; i < (int)ds_nhiemvu.size(); i++) {
        cout << "  [" << i << "] " << ds_nhiemvu[i].ten 
             << " - " << ds_nhiemvu[i].thoi_gian_giay << "s" << endl;
    }
    cout << "===============================" << endl;

    thread checker_thread(thread_kiem_tra_xao_nhang);
    checker_thread.detach();

    httplib::Server svr;

    // ===== CORS + Static Files =====
    svr.set_default_headers({
        { "Access-Control-Allow-Origin", "*" },
        { "Access-Control-Allow-Methods", "GET, POST, OPTIONS" },
        { "Access-Control-Allow-Headers", "Content-Type" }
    });

    // Handle OPTIONS requests
    svr.Options(".*", [](const httplib::Request&, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type");
    });

    // ===== Serve Static Files =====
    svr.Get("/", [](const httplib::Request&, httplib::Response& res) {
        ifstream f("public/index.html");
        if (f.is_open()) {
            stringstream buffer;
            buffer << f.rdbuf();
            res.set_content(buffer.str(), "text/html; charset=utf-8");
        } else {
            res.set_content("<!DOCTYPE html><html><body>File not found: public/index.html</body></html>", "text/html");
        }
    });

    svr.Get("/script.js", [](const httplib::Request&, httplib::Response& res) {
        ifstream f("public/script.js");
        if (f.is_open()) {
            stringstream buffer;
            buffer << f.rdbuf();
            res.set_content(buffer.str(), "application/javascript; charset=utf-8");
        }
    });

    svr.Get("/style.css", [](const httplib::Request&, httplib::Response& res) {
        ifstream f("public/style.css");
        if (f.is_open()) {
            stringstream buffer;
            buffer << f.rdbuf();
            res.set_content(buffer.str(), "text/css; charset=utf-8");
        }
    });

    // ===== API Endpoints =====
    svr.Get("/api/get-tasks", [&](const httplib::Request&, httplib::Response& res) {
        lock_guard<mutex> lock(ds_mutex);
        json response;
        response["tasks"] = json::array();
        for (int i = 0; i < (int)ds_nhiemvu.size(); i++) {
            json task = nhiem_vu_to_json(ds_nhiemvu[i]);
            task["index"] = i;
            response["tasks"].push_back(task);
        }
        response["current_task_index"] = index_dang_lam;
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(response.dump(), "application/json");
        cout << "[API] GET /api/get-tasks - " << ds_nhiemvu.size() << " tasks" << endl;
    });

    svr.Post("/api/start-task", [&](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        try {
            json request_body = json::parse(req.body);
            int idx = request_body["index"];

            lock_guard<mutex> lock(ds_mutex);

            if (idx < 0 || idx >= (int)ds_nhiemvu.size() || ds_nhiemvu[idx].trang_thai == HOAN_THANH) {
                json response;
                response["success"] = false;
                response["message"] = "Khong hop le!";
                res.set_content(response.dump(), "application/json");
                cout << "[API] POST /api/start-task - FAILED (invalid index)" << endl;
                return;
            }

            if (index_dang_lam >= 0) {
                ds_nhiemvu[index_dang_lam].trang_thai = HOAN_THANH;
            }

            index_dang_lam = idx;
            ds_nhiemvu[idx].trang_thai = DANG_LAM;
            dang_tam_dung = false;
            da_ghi_log = false;
            hop_le_hien_tai = true;

            SetWindowPos(console_window, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);

            json response;
            response["success"] = true;
            response["message"] = "Bat dau nhiem vu: " + ds_nhiemvu[idx].ten;
            res.set_content(response.dump(), "application/json");
            cout << "[API] POST /api/start-task - Started: " << ds_nhiemvu[idx].ten << endl;
        } catch (exception& e) {
            json response;
            response["success"] = false;
            response["message"] = string(e.what());
            res.set_content(response.dump(), "application/json");
            cout << "[API] POST /api/start-task - ERROR: " << e.what() << endl;
        }
    });

    svr.Post("/api/pause-task", [&](const httplib::Request&, httplib::Response& res) {
        lock_guard<mutex> lock(ds_mutex);
        dang_tam_dung = true;
        json response;
        response["success"] = true;
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(response.dump(), "application/json");
        cout << "[API] POST /api/pause-task" << endl;
    });

    svr.Post("/api/resume-task", [&](const httplib::Request&, httplib::Response& res) {
        lock_guard<mutex> lock(ds_mutex);
        dang_tam_dung = false;
        json response;
        response["success"] = true;
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(response.dump(), "application/json");
        cout << "[API] POST /api/resume-task" << endl;
    });

    svr.Get("/api/status", [&](const httplib::Request&, httplib::Response& res) {
        lock_guard<mutex> lock(ds_mutex);
        json response;
        response["index_dang_lam"] = index_dang_lam;
        response["dang_tam_dung"] = dang_tam_dung;
        response["hop_le"] = hop_le_hien_tai;
        
        if (index_dang_lam >= 0 && index_dang_lam < (int)ds_nhiemvu.size()) {
            response["current_task"] = nhiem_vu_to_json(ds_nhiemvu[index_dang_lam]);
        }
        
        response["all_completed"] = da_xong_het(ds_nhiemvu);
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_content(response.dump(), "application/json");
    });

    cout << "Server dang chay tren http://localhost:8080" << endl;
    cout << "Mo tro duyệt web: http://localhost:8080" << endl;
    cout << endl;

    svr.listen("localhost", 8080);

    return 0;
}